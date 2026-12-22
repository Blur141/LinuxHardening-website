import type { Check, Sys } from '../types.ts';
import { arch, deb, el, el8, sh, sshApply, sshSet, sshSocket, sshUnit, sshUnset } from '../shell.ts';

const man = { label: 'sshd_config manual', url: 'https://man.openbsd.org/sshd_config' };

export function ssh(s: Sys): Check[] {
  const kbd = el8(s) ? 'ChallengeResponseAuthentication no' : 'KbdInteractiveAuthentication no';
  const keysOnly = ['PasswordAuthentication no', kbd];
  const root = ['PermitRootLogin no'];
  const limits = ['MaxAuthTries 4', 'LoginGraceTime 30', 'MaxStartups 10:30:60'];
  const forward = ['X11Forwarding no', 'AllowAgentForwarding no'];
  const group = ['AllowGroups ssh-users'];
  const alive = ['ClientAliveInterval 300', 'ClientAliveCountMax 2'];
  const macs = ['MACs -*sha1*,umac-64*'];
  const banner = ['Banner /etc/issue.net'];
  const port = ['Port 2222'];
  const test = (k: string) => `sudo sshd -T | grep -Ei '^(${k}) '`;

  const list: Check[] = [];
  if (arch(s)) list.push({
    id: 'ssh-install', title: 'Install the SSH server', priority: 'first',
    why: 'Arch does not install OpenSSH by default. Skip this whole area if you never log in remotely.',
    steps: [{ code: 'sudo pacman -Syu --needed openssh\nsudo systemctl enable --now sshd' }],
    verify: { code: 'systemctl is-active sshd', expect: 'active' },
    undo: 'sudo systemctl disable --now sshd', source: { label: 'ArchWiki: OpenSSH', url: 'https://wiki.archlinux.org/title/OpenSSH' },
  });
  list.push(
    {
      id: 'ssh-keys-only', title: 'Use SSH keys and turn off passwords', priority: 'first',
      why: 'Bots try common passwords on every public server, all day. A key cannot be guessed, so those attempts stop mattering.',
      risk: 'You will be locked out if your key does not work yet. Do every step in order, and keep your current session open until a new one connects. If you use one-time codes through PAM, this also turns those off.',
      steps: [
        { text: 'On your own computer, create a key and copy it to the server. Set a passphrase when asked.', code: 'ssh-keygen -t ed25519\nssh-copy-id you@server' },
        { text: 'Still on your computer, prove the key works. This must log you in without asking for the server password.', code: 'ssh -o PasswordAuthentication=no you@server' },
        { text: 'On the server, turn passwords off.', code: `${sshSet(s, 'keys-only', keysOnly)}\n${sshApply(s)}` },
      ],
      verify: { code: test('passwordauthentication|kbdinteractiveauthentication|challengeresponseauthentication'), expect: 'Every line ends in "no". Then open a second session before closing this one.' },
      undo: sshUnset(s, 'keys-only', keysOnly), source: man,
    },
    {
      id: 'ssh-root', title: 'Block root from logging in', priority: 'first',
      why: 'Every Linux system has a root account, so attackers always have a valid name to try. Logging in as yourself and using sudo also records who did what.',
      risk: 'Check that your own account can use sudo first, or nobody will be able to manage the server.',
      steps: [
        { text: 'From your own account, confirm sudo works.', code: 'sudo -v && echo "sudo works"' },
        { code: `${sshSet(s, 'no-root', root)}\n${sshApply(s)}` },
      ],
      verify: { code: test('permitrootlogin'), expect: 'permitrootlogin no' },
      undo: sshUnset(s, 'no-root', root), source: man,
    },
    {
      id: 'ssh-group', title: 'Allow only one group to log in', priority: 'important',
      why: 'Without a list, any account with a valid key or password can log in, including ones made for services. A group makes access a decision.',
      risk: 'Add yourself to the group before turning this on, or you will be locked out.',
      steps: [
        { text: 'Create the group and add yourself. Replace "you" with your user name.', code: 'sudo groupadd -f ssh-users\nsudo usermod -aG ssh-users you\ngetent group ssh-users' },
        { text: 'Continue only if your name appears in that last line.', code: `${sshSet(s, 'group', group)}\n${sshApply(s)}` },
      ],
      verify: { code: test('allowgroups'), expect: 'allowgroups ssh-users' },
      undo: sshUnset(s, 'group', group), source: man,
    },
    {
      id: 'ssh-limits', title: 'Limit login attempts', priority: 'important',
      why: 'This gives each connection fewer guesses and less time, and slows down floods of half-open logins.',
      risk: 'If your computer holds many keys, SSH may use up its attempts before it reaches the right one. Name the key with ssh -i to fix that.',
      steps: [{ code: `${sshSet(s, 'limits', limits)}\n${sshApply(s)}` }],
      verify: { code: test('maxauthtries|logingracetime|maxstartups'), expect: 'The three values you just set.' },
      undo: sshUnset(s, 'limits', limits), source: man,
    },
    {
      id: 'ssh-forwarding', title: 'Turn off screen and key forwarding', priority: 'important',
      why: 'With agent forwarding on, someone with root on this server can use your keys while you are connected. X11 forwarding opens a similar path to your screen and keyboard.',
      risk: 'Remote graphical programs, and jumping through this server with a forwarded key, will stop working. Use ssh -J for jumps instead. It never exposes your key.',
      steps: [{ code: `${sshSet(s, 'forwarding', forward)}\n${sshApply(s)}` }],
      verify: { code: test('x11forwarding|allowagentforwarding'), expect: 'Both lines end in "no".' },
      undo: sshUnset(s, 'forwarding', forward), source: man,
    },
    el(s)
      ? {
          id: 'ssh-crypto', title: 'Keep the system crypto policy strong', priority: 'important',
          why: 'On this system one policy controls encryption for SSH, TLS and more. Cipher lists added at the end of sshd_config are ignored, so check the policy instead.',
          risk: 'The FUTURE policy is stricter, but it can block older clients and websites. DEFAULT is right for most servers.',
          steps: [{ code: 'update-crypto-policies --show' }, { text: 'If it shows LEGACY, go back to the default and restart.', code: 'sudo update-crypto-policies --set DEFAULT\nsudo systemctl reboot' }],
          verify: { code: 'update-crypto-policies --show', expect: 'DEFAULT, or a stricter policy that you chose.' },
          source: { label: 'Red Hat: Make OpenSSH more secure', url: 'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/10/secure-making_openssh_more_secure' },
        }
      : {
          id: 'ssh-crypto', title: 'Remove old SHA-1 signatures', priority: 'extra',
          why: 'Current OpenSSH already picks strong encryption. It still accepts a few old message checks for very old clients. The minus sign removes only those, so you keep getting better defaults with each update.',
          risk: 'Clients more than about ten years old may fail to connect.',
          steps: [{ code: `${sshSet(s, 'macs', macs)}\n${sshApply(s)}` }],
          verify: { code: 'sudo sshd -T | grep ^macs', expect: 'A list with no "sha1" and no "umac-64" in it.' },
          undo: sshUnset(s, 'macs', macs), source: man,
        },
    {
      id: 'ssh-dead', title: 'Close dead connections', priority: 'extra',
      why: 'This drops sessions whose computer has vanished, after about ten minutes. It does not log out someone who is only idle. For that, see the shell timeout under Users.',
      steps: [{ code: `${sshSet(s, 'alive', alive)}\n${sshApply(s)}` }],
      verify: { code: test('clientaliveinterval|clientalivecountmax'), expect: '300 and 2' },
      undo: sshUnset(s, 'alive', alive), source: man,
    },
    {
      id: 'ssh-port', title: 'Move SSH to another port', priority: 'extra',
      why: 'This only cuts log noise from bots. It does not stop anyone who scans your server, so do the key and root checks first.',
      risk: 'Open the new port before you move, including in your cloud provider’s firewall. Keep this session open until the new port works.',
      steps: [
        { text: el(s) ? 'Open the port in the firewall and tell SELinux about it.' : 'Open the port in the firewall.',
          code: el(s)
            ? sh`sudo firewall-cmd --permanent --add-port=2222/tcp
sudo firewall-cmd --reload
sudo dnf install -y policycoreutils-python-utils
sudo semanage port -a -t ssh_port_t -p tcp 2222`
            : deb(s) ? "sudo ufw allow 2222/tcp comment 'SSH'"
            : sh`# In /etc/nftables.conf, change "tcp dport 22" to "tcp dport { 22, 2222 }", then:
sudo nft -c -f /etc/nftables.conf && sudo systemctl reload nftables` },
        { text: sshSocket(s) ? 'Ubuntu starts SSH from a socket, so restart the socket and not only the service.' : 'Change the port and restart SSH.',
          code: `${sshSet(s, 'port', port)}\nsudo sshd -t && ${sshSocket(s) ? 'sudo systemctl daemon-reload && sudo systemctl restart ssh.socket' : `sudo systemctl restart ${sshUnit(s)}`}` },
        { text: 'From your own computer, connect on the new port. Close port 22 only after this works.', code: 'ssh -p 2222 you@server' },
      ],
      verify: { code: 'sudo ss -tlnp | grep 2222', expect: 'At least one line that says LISTEN.' },
      undo: sshSocket(s)
        ? 'sudo rm /etc/ssh/sshd_config.d/00-port.conf\nsudo systemctl daemon-reload && sudo systemctl restart ssh.socket'
        : sshUnset(s, 'port', port).replace('try-reload-or-restart', 'restart'),
      source: sshSocket(s)
        ? { label: 'Ubuntu: SSH socket activation', url: 'https://discourse.ubuntu.com/t/sshd-now-uses-socket-based-activation-ubuntu-22-10-and-later/30189/1' } : man,
    },
    {
      id: 'ssh-banner', title: 'Show a legal notice before login', priority: 'extra',
      why: 'Some company policies and audits ask for one. It does not stop attacks. Leave out the server name and version, so the notice gives nothing away.',
      steps: [{ code: `echo 'Authorized users only. Activity is recorded.' | sudo tee /etc/issue.net\n${sshSet(s, 'banner', banner)}\n${sshApply(s)}` }],
      verify: { code: test('banner'), expect: 'banner /etc/issue.net' },
      undo: sshUnset(s, 'banner', banner), source: man,
    },
  );
  return list;
}
