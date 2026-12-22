import type { Sys } from './types.ts';

/** Raw template tag, so shell backslashes can be written as they are. */
export const sh = String.raw;

export const deb = (s: Sys) => s.family === 'debian';
export const el = (s: Sys) => s.family === 'rhel';
export const arch = (s: Sys) => s.family === 'arch';
export const fedora = (s: Sys) => s.distro === 'fedora';
export const ubuntu = (s: Sys) => s.distro === 'ubuntu';
/** RHEL 8 and its rebuilds. */
export const el8 = (s: Sys) => el(s) && !fedora(s) && s.major === 8;

export const install = (s: Sys, pkgs: string) =>
  deb(s) ? `sudo apt update\nsudo apt install -y ${pkgs}`
  : el(s) ? `sudo dnf install -y ${pkgs}`
  : `sudo pacman -Syu --needed ${pkgs}`;

/** Write a whole file. The quoted EOF stops the shell from expanding anything inside. */
export const write = (path: string, body: string) =>
  `sudo tee ${path} >/dev/null <<'EOF'\n${body.trim()}\nEOF`;

export const sshUnit = (s: Sys) => (deb(s) ? 'ssh' : 'sshd');
/** Ubuntu 24.04 and later start SSH from a systemd socket. */
export const sshSocket = (s: Sys) => ubuntu(s) && s.major >= 24;
export const sshApply = (s: Sys) => `sudo sshd -t && sudo systemctl try-reload-or-restart ${sshUnit(s)}`;

/** sshd keeps the first value it reads, so new settings must come before the existing ones. */
export const sshSet = (s: Sys, name: string, lines: string[]) =>
  el8(s)
    ? `sudo cp -n /etc/ssh/sshd_config /etc/ssh/sshd_config.orig\nsudo sed -i '1i ${lines.join('\\n')}' /etc/ssh/sshd_config`
    : write(`/etc/ssh/sshd_config.d/00-${name}.conf`, lines.join('\n'));
export const sshUnset = (s: Sys, name: string, lines: string[]) =>
  (el8(s)
    ? lines.map((l) => `sudo sed -i '0,/^${l}$/{/^${l}$/d}' /etc/ssh/sshd_config`).join('\n')
    : `sudo rm /etc/ssh/sshd_config.d/00-${name}.conf`) + `\n${sshApply(s)}`;
