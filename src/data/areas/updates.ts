import type { Check, Sys } from '../types.ts';
import { arch, deb, fedora, install, sh, write } from '../shell.ts';

export function updates(s: Sys): Check[] {
  const reboot: Check = {
    id: 'updates-reboot',
    title: 'Check whether a restart is waiting',
    priority: 'important',
    why: 'A new kernel or library only protects you once it is running. Servers that never restart keep running the old, vulnerable code.',
    steps: [{
      code: deb(s) ? sh`sudo apt install -y needrestart
sudo needrestart -r l`
        : arch(s) ? sh`uname -r
pacman -Q linux`
        : fedora(s) ? 'sudo dnf needs-restarting'
        : sh`sudo dnf install -y dnf-utils
sudo needs-restarting -r`,
    }],
    verify: deb(s)
      ? { code: 'ls /run/reboot-required', expect: 'If this file exists, a restart is needed.' }
      : arch(s)
        ? { code: 'ls /usr/lib/modules/$(uname -r)', expect: '"No such file or directory" means the running kernel was replaced and you should restart.' }
        : { code: 'uname -r; rpm -q --last kernel-core | head -1', expect: 'The running kernel should match the newest one installed.' },
  };
  if (arch(s)) return [
    {
      id: 'updates-manual',
      title: 'Update the whole system regularly',
      priority: 'first',
      why: 'Arch only supports fully updated systems. Security fixes arrive as normal updates, so the way to get them is to update everything, at least weekly.',
      risk: 'Never run pacman -Sy with a package name. Partial updates can break the system. Read the news on archlinux.org before large updates.',
      steps: [{ code: 'sudo pacman -Syu' }, { text: 'List installed packages with known security problems.', code: 'sudo pacman -S --needed arch-audit\narch-audit' }],
      verify: { code: 'pacman -Qu', expect: 'No output means everything is up to date with your last sync.' },
      source: { label: 'ArchWiki: System maintenance', url: 'https://wiki.archlinux.org/title/System_maintenance' },
    }, reboot];
  if (deb(s)) return [
    {
      id: 'updates-automatic',
      title: 'Install security updates automatically',
      priority: 'first',
      why: 'Most break-ins use holes that already have a fix. Automatic security updates close them without anyone having to remember.',
      risk: 'Services can restart during an update. The daily run does not reboot the server unless you turn that on.',
      steps: [
        { code: install(s, 'unattended-upgrades') },
        { text: 'Turn on the daily check and install.', code: write('/etc/apt/apt.conf.d/20auto-upgrades', `APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";`) },
      ],
      verify: { code: 'sudo unattended-upgrade --dry-run --debug 2>&1 | head -20', expect: 'A line starting with "Allowed origins" that includes the security archive.' },
      undo: sh`sudo sed -i 's/"1"/"0"/' /etc/apt/apt.conf.d/20auto-upgrades`,
      source: { label: 'Debian Wiki: UnattendedUpgrades', url: 'https://wiki.debian.org/UnattendedUpgrades' },
    }, reboot];
  const timer = fedora(s) ? 'dnf5-automatic.timer' : 'dnf-automatic.timer';
  return [
    {
      id: 'updates-automatic',
      title: 'Install security updates automatically',
      priority: 'first',
      why: 'Most break-ins use holes that already have a fix. Automatic security updates close them without anyone having to remember.',
      risk: 'Services can restart during an update. Test on a staging server first if downtime matters.',
      steps: [
        { code: `sudo dnf install -y ${fedora(s) ? 'dnf5-plugin-automatic' : 'dnf-automatic'}` },
        fedora(s)
          ? { text: 'Choose security updates only, and install them instead of just downloading.', code: write('/etc/dnf/automatic.conf', '[commands]\nupgrade_type = security\ndownload_updates = yes\napply_updates = yes') }
          : { text: 'Choose security updates only, and install them instead of just downloading.', code: sh`sudo cp -n /etc/dnf/automatic.conf /etc/dnf/automatic.conf.orig
sudo sed -i -e 's/^upgrade_type.*/upgrade_type = security/' -e 's/^apply_updates.*/apply_updates = yes/' /etc/dnf/automatic.conf` },
        { code: `sudo systemctl enable --now ${timer}` },
      ],
      verify: { code: `systemctl list-timers ${timer}`, expect: 'One timer with a date in the NEXT column.' },
      undo: `sudo systemctl disable --now ${timer}`,
      source: { label: 'DNF Automatic documentation', url: 'https://dnf.readthedocs.io/en/latest/automatic.html' },
    }, reboot];
}
