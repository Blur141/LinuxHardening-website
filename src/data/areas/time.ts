import type { Check, Sys } from '../types.ts';
import { deb, install, sh, ubuntu, write } from '../shell.ts';

export function time(s: Sys): Check[] {
  const unit = deb(s) ? 'chrony' : 'chronyd';
  const conf = deb(s) ? '/etc/chrony/chrony.conf' : '/etc/chrony.conf';
  const ready = ubuntu(s) && s.major >= 26;
  const nts = 'server time.cloudflare.com iburst nts\nserver nts.netnod.se iburst nts\nserver ptbtime1.ptb.de iburst nts';
  const src = { label: 'chrony documentation', url: 'https://chrony-project.org/documentation.html' };
  return [
    {
      id: 'time-on', title: 'Keep the clock right', priority: 'important',
      why: 'With the wrong time, certificates and one-time codes fail, and you cannot line up logs from two servers.',
      steps: [{ code: `${install(s, 'chrony')}\nsudo systemctl enable --now ${unit}` }],
      verify: { code: 'chronyc tracking', expect: '"Leap status: Normal", and a system time offset well below one second.' },
      undo: `sudo systemctl disable --now ${unit}`, source: src,
    },
    ready
      ? {
          id: 'time-nts', title: 'Check that time servers are authenticated', priority: 'extra',
          why: 'Ordinary time messages can be faked on the network. This release already uses servers that sign their answers (NTS), so you only need to check that it works.',
          steps: [{ code: 'sudo chronyc -N authdata' }],
          verify: { code: 'sudo chronyc -N authdata', expect: 'NTS in the Mode column, and a number above 0 under Cook. If not, allow outgoing TCP port 4460.' }, source: src,
        }
      : {
          id: 'time-nts', title: 'Use time servers that prove who they are', priority: 'extra',
          why: 'Ordinary time messages can be faked on the network. NTS servers sign their answers.',
          risk: 'The server needs outgoing TCP port 4460 and UDP port 123. Some cloud providers want you to use their own time source. Keep theirs if so.',
          steps: [
            { text: 'Turn off the unsigned servers and add signed ones.', code: `sudo cp -n ${conf} ${conf}.orig\nsudo sed -i -E 's/^(pool|server) /#&/' ${conf}\n${deb(s)
              ? write('/etc/chrony/sources.d/nts.sources', nts)
              : `sudo tee -a ${conf} >/dev/null <<'EOF'\n${nts}\nEOF`}` },
            { code: `sudo systemctl restart ${unit}` },
          ],
          verify: { code: 'sudo chronyc -N authdata', expect: 'NTS in the Mode column, and a number above 0 under Cook.' },
          undo: `sudo cp ${conf}.orig ${conf}\n${deb(s) ? 'sudo rm /etc/chrony/sources.d/nts.sources\n' : ''}sudo systemctl restart ${unit}`,
          source: { label: 'chrony: NTS questions', url: 'https://chrony-project.org/faq.html' },
        },
    {
      id: 'time-client', title: 'Do not serve time to strangers', priority: 'extra',
      why: 'Chrony answers other computers only if you add an allow line. An open time server can be abused to flood someone else.',
      risk: 'Do not paste "restrict" lines from older guides. They belong to a different program, ntpd, and chrony will refuse to start.',
      steps: [{ text: 'Look for allow lines. Remove any that you did not add on purpose.', code: sh`sudo grep -rnE '^\s*allow' ${deb(s) ? '/etc/chrony/' : conf}` }],
      verify: { code: "sudo ss -ulpn | grep ':123 '", expect: 'No output, so nothing is answering time requests.' }, source: src,
    },
  ];
}
