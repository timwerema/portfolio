/**
 * Security+ style practice (written against the public CompTIA Security+ SY0-701 objective areas).
 * GENERATED study material, not official CompTIA content: questions are built from the small fact tables below
 * (standard, widely published facts) or computed (risk maths, subnet maths). Check anything surprising against
 * your own study guide.
 */
import type { Problem, Skill, Step } from './oslab';
import { int, pick, type Rng, shuffled } from './rng';

const mc = (r: Rng, ask: string, answer: string, pool: readonly string[], why: string, hint: string, traps?: Record<string, string>): Step => {
    const wrong = shuffled(
        r,
        [...new Set(pool)].filter((x) => x !== answer),
    ).slice(0, 3);
    return { ask, kind: 'choice', choices: shuffled(r, [answer, ...wrong]), answer, why, hint, traps };
};

/* ------------------------------------------------------------------ ports */

/** Default ports. [service, port, what it is for, secure?] */
export const PORTS: [string, number, string][] = [
    ['FTP (control)', 21, 'file transfer, unencrypted'],
    ['SSH', 22, 'encrypted remote shell; also carries SFTP and SCP'],
    ['Telnet', 23, 'remote shell, unencrypted (replace with SSH)'],
    ['SMTP', 25, 'sending mail between servers'],
    ['DNS', 53, 'name lookups'],
    ['TFTP', 69, 'trivial file transfer over UDP, no authentication'],
    ['HTTP', 80, 'web, unencrypted'],
    ['Kerberos', 88, 'ticket-based authentication'],
    ['POP3', 110, 'downloading mail, unencrypted'],
    ['NTP', 123, 'time synchronisation'],
    ['IMAP', 143, 'reading mail on the server, unencrypted'],
    ['SNMP', 161, 'network device monitoring'],
    ['LDAP', 389, 'directory lookups, unencrypted'],
    ['HTTPS', 443, 'web over TLS'],
    ['SMB', 445, 'Windows file sharing'],
    ['Syslog', 514, 'log forwarding over UDP'],
    ['LDAPS', 636, 'LDAP over TLS'],
    ['IMAPS', 993, 'IMAP over TLS'],
    ['POP3S', 995, 'POP3 over TLS'],
    ['Microsoft SQL Server', 1433, 'database'],
    ['RADIUS (authentication)', 1812, 'central authentication for network access'],
    ['MySQL', 3306, 'database'],
    ['RDP', 3389, 'Windows remote desktop'],
];
const SECURE_SWAP: [string, string][] = [
    ['Telnet', 'SSH'],
    ['HTTP', 'HTTPS'],
    ['LDAP', 'LDAPS'],
    ['IMAP', 'IMAPS'],
    ['POP3', 'POP3S'],
    ['FTP (control)', 'SSH'],
];

function ports(r: Rng, level: number): Problem {
    const rows = shuffled(r, PORTS).slice(0, 3);
    const steps: Step[] = rows.map(([svc, port, what], i) =>
        i % 2 === 0
            ? mc(
                  r,
                  `Which port does ${svc} use by default?`,
                  String(port),
                  PORTS.map((p) => String(p[1])),
                  `${svc} uses port ${port} (${what}).`,
                  'Group them: mail (25, 110, 143, 993, 995), web (80, 443), remote access (22, 23, 3389), directory (389, 636).',
              )
            : mc(
                  r,
                  `A firewall log shows traffic to port ${port}. Which service is that by default?`,
                  svc,
                  PORTS.map((p) => p[0]),
                  `Port ${port} is ${svc} (${what}).`,
                  'Think about which family the number belongs to: mail, web, remote access or directory.',
              ),
    );
    if (level >= 2) {
        const [bad, good] = pick(r, SECURE_SWAP);
        const g = PORTS.find((p) => p[0] === good)!;
        steps.push(
            mc(
                r,
                `An audit finds ${bad} in use. Which protocol and port should replace it?`,
                `${good} on ${g[1]}`,
                PORTS.filter((p) => p[0] !== bad).map((p) => `${p[0]} on ${p[1]}`),
                `${bad} sends data in clear text. ${good} on port ${g[1]} is the encrypted replacement.`,
                'Look for the encrypted version of the same job.',
            ),
        );
    }
    return { skill: 'sec-ports', title: 'Ports and protocols', setup: 'Default ports.', steps };
}

/* ------------------------------------------------------------------ CIA triad */

const CIA: [string, 'Confidentiality' | 'Integrity' | 'Availability', string][] = [
    [
        'A flood of traffic knocks the company website offline.',
        'Availability',
        'The data is not read or changed; people simply cannot reach the service.',
    ],
    ['An attacker changes a salary figure in the payroll database.', 'Integrity', 'The data was altered without authorisation.'],
    ["Someone reads a password over a colleague's shoulder.", 'Confidentiality', 'Information was seen by someone who should not see it.'],
    ['A laptop with an unencrypted customer list is stolen.', 'Confidentiality', 'The thief can read private data.'],
    ['A power cut takes down a server room that has no backup power.', 'Availability', 'The systems cannot be used.'],
    ['A downloaded installer no longer matches the hash published by the vendor.', 'Integrity', 'A hash mismatch means the file was changed.'],
    ['Traffic on open Wi-Fi is captured and read by a stranger.', 'Confidentiality', 'Eavesdropping exposes data to the wrong person.'],
    ['A failed disk in a server with no redundancy stops the order system.', 'Availability', 'A single point of failure took the service down.'],
    ['A message is modified in transit and the receiver cannot tell.', 'Integrity', 'The content is no longer trustworthy.'],
];
const CIA_CONTROL: [string, 'Confidentiality' | 'Integrity' | 'Availability', string][] = [
    ['Full-disk encryption', 'Confidentiality', 'Encryption keeps data unreadable to anyone without the key.'],
    ['Hashing a file and comparing the result later', 'Integrity', 'A hash detects any change.'],
    ['A digital signature on a document', 'Integrity', 'A signature proves the content has not changed (and who signed it).'],
    ['RAID and a failover server', 'Availability', 'Redundancy keeps the service running when a part fails.'],
    ['Access control lists on a shared folder of HR files', 'Confidentiality', 'They limit who can read the data.'],
    ['A backup generator and a UPS', 'Availability', 'They keep systems powered.'],
    ['Regular, tested backups', 'Availability', 'They let you restore service after loss.'],
];
function cia(r: Rng): Problem {
    const a = shuffled(r, CIA).slice(0, 2);
    const b = pick(r, CIA_CONTROL);
    const all = ['Confidentiality', 'Integrity', 'Availability'];
    const hint = 'Confidentiality: who can SEE it. Integrity: has it been CHANGED. Availability: can people USE it.';
    return {
        skill: 'sec-cia',
        title: 'CIA triad',
        setup: 'Which part of the CIA triad is involved?',
        steps: [
            ...a.map(
                ([s, ans, why]): Step => ({
                    ask: `${s} Which is mainly harmed?`,
                    kind: 'choice',
                    choices: all,
                    answer: ans,
                    why: `${ans}. ${why}`,
                    hint,
                }),
            ),
            { ask: `${b[0]} mainly protects which?`, kind: 'choice', choices: all, answer: b[1], why: `${b[1]}. ${b[2]}`, hint },
        ],
    };
}

/* ------------------------------------------------------------------ cryptography */

export const ALGOS: [string, 'Symmetric encryption' | 'Asymmetric encryption' | 'Hashing'][] = [
    ['AES', 'Symmetric encryption'],
    ['3DES', 'Symmetric encryption'],
    ['ChaCha20', 'Symmetric encryption'],
    ['Blowfish', 'Symmetric encryption'],
    ['RC4', 'Symmetric encryption'],
    ['RSA', 'Asymmetric encryption'],
    ['ECC (elliptic curve)', 'Asymmetric encryption'],
    ['Diffie-Hellman', 'Asymmetric encryption'],
    ['SHA-256', 'Hashing'],
    ['SHA-1', 'Hashing'],
    ['MD5', 'Hashing'],
    ['SHA-3', 'Hashing'],
];
function crypto(r: Rng, level: number): Problem {
    const kinds = ['Symmetric encryption', 'Asymmetric encryption', 'Hashing'];
    const [x, y] = shuffled(r, ['Alice', 'Bob', 'Carol', 'Dave']);
    const keys = [`${x}'s public key`, `${x}'s private key`, `${y}'s public key`, `${y}'s private key`];
    const keyQs: [string, string, string][] = [
        [
            `${x} sends ${y} a confidential message using asymmetric encryption. Which key encrypts it?`,
            `${y}'s public key`,
            `Anyone may have ${y}'s public key, but only ${y}'s private key can undo it.`,
        ],
        [
            `${y} receives a message encrypted for them with asymmetric encryption. Which key decrypts it?`,
            `${y}'s private key`,
            `Only the matching private key, which ${y} never shares, can decrypt.`,
        ],
        [
            `${x} digitally signs a contract. Which key creates the signature?`,
            `${x}'s private key`,
            `Only ${x} has that key, which is what makes the signature proof it came from ${x}.`,
        ],
        [
            `${y} wants to check ${x}'s digital signature. Which key verifies it?`,
            `${x}'s public key`,
            `A signature made with ${x}'s private key is checked with ${x}'s public key.`,
        ],
    ];
    const algos = shuffled(r, ALGOS).slice(0, 2);
    const kq = shuffled(r, keyQs).slice(0, level >= 2 ? 2 : 1);
    return {
        skill: 'sec-crypto',
        title: 'Cryptography basics',
        setup: 'Symmetric: one shared key. Asymmetric: a public and a private key. Hashing: one-way, no key.',
        steps: [
            ...algos.map(
                ([name, kind]): Step => ({
                    ask: `${name} is an example of…`,
                    kind: 'choice',
                    choices: kinds,
                    answer: kind,
                    why: `${name} is ${kind.toLowerCase()}.${kind === 'Hashing' ? ' A hash cannot be reversed; it is used to check integrity and store passwords.' : ''}${name === 'MD5' || name === 'SHA-1' ? ` ${name} is considered weak today because collisions can be found.` : ''}${name === 'Diffie-Hellman' ? ' It is used to agree on a shared key over an open channel.' : ''}`,
                    hint: 'Names starting with SHA or MD are hashes. AES and DES family are symmetric. RSA, ECC and Diffie-Hellman are asymmetric.',
                }),
            ),
            ...kq.map(
                ([ask, ans, why]): Step => ({
                    ask,
                    kind: 'choice',
                    choices: keys,
                    answer: ans,
                    why,
                    hint: "Encrypt with the RECEIVER'S public key. Sign with your OWN private key.",
                }),
            ),
        ],
    };
}

/* ------------------------------------------------------------------ attacks */

/** [name, description, group]. Wrong options are drawn from other entries, never from the listed look-alikes. */
export const ATTACKS: [string, string, string][] = [
    ['Phishing', 'Thousands of people receive the same email, which pretends to be from a bank and links to a fake login page.', 'social'],
    [
        'Spear phishing',
        'One named employee receives an email written just for them, mentioning their manager and a real project, with a malicious link.',
        'social',
    ],
    ['Whaling', 'The chief financial officer receives a carefully tailored email asking them to approve a large wire transfer.', 'social'],
    ['Vishing', 'Someone phones the help desk claiming to be an executive who is locked out and needs a password reset.', 'social'],
    ['Smishing', 'A text message says a parcel is held and gives a link to "pay a small fee".', 'social'],
    ['Tailgating', 'A stranger follows an employee through a badge-controlled door before it closes.', 'physical'],
    ['Shoulder surfing', 'Someone watches a person type their PIN at a cash machine.', 'physical'],
    ['Dumpster diving', 'An attacker goes through the office rubbish and finds printed network diagrams.', 'physical'],
    ['SQL injection', "Typing ' OR 1=1 -- into a login form returns every row of the users table.", 'app'],
    ['Cross-site scripting (XSS)', "A comment containing a <script> tag is stored on a forum and runs in every visitor's browser.", 'app'],
    ['On-path attack', 'An attacker sits between a user and a website, relaying and reading the traffic both ways.', 'network'],
    ['Distributed denial of service (DDoS)', 'Thousands of compromised devices flood one server with requests until it stops responding.', 'network'],
    ['Brute force', 'A tool tries every possible password for one account until one works.', 'password'],
    ['Password spraying', 'A tool tries one common password, such as "Winter2026!", against every account in the company.', 'password'],
    ['Credential stuffing', 'Usernames and passwords leaked from another website are tried on this one.', 'password'],
    ['Ransomware', 'Files are encrypted and a note demands payment for the key.', 'malware'],
    ['Trojan', 'A free game that works as advertised also quietly installs a backdoor.', 'malware'],
    ['Worm', 'Malware spreads from machine to machine across the network with no user action.', 'malware'],
    ['Keylogger', 'Hidden software records everything typed and sends it to an attacker.', 'malware'],
    ['Logic bomb', "Code hidden in a payroll system deletes records if the author's name ever leaves the staff list.", 'malware'],
    ['Rootkit', 'Malware hides deep in the operating system so its files and processes do not show up in normal tools.', 'malware'],
    ['Typosquatting', 'A site at a misspelled web address copies a well-known brand to catch people who mistype it.', 'social'],
];
const ALIKE: Record<string, string[]> = {
    Phishing: ['Spear phishing', 'Whaling', 'Smishing'],
    'Spear phishing': ['Phishing', 'Whaling'],
    Whaling: ['Spear phishing', 'Phishing'],
    'Brute force': ['Password spraying', 'Credential stuffing'],
    'Password spraying': ['Brute force', 'Credential stuffing'],
    'Credential stuffing': ['Brute force', 'Password spraying'],
    Trojan: ['Rootkit', 'Keylogger'],
    Keylogger: ['Trojan', 'Rootkit'],
    Rootkit: ['Trojan'],
};
const ATTACK_TIP: Record<string, string> = {
    social: 'Who is targeted, and through which channel (email, phone, text)?',
    physical: 'This one happens in the physical world.',
    app: 'Which kind of input is being abused: a database query or a web page?',
    network: 'Is the goal to listen in, or to overwhelm?',
    password: 'One account with many passwords? Many accounts with one password? Or stolen pairs reused?',
    malware: 'What does it do: spread, hide, lock, record, or wait?',
};
function attacks(r: Rng, level: number): Problem {
    const rows = shuffled(r, ATTACKS).slice(0, 3);
    return {
        skill: 'sec-attacks',
        title: 'Name the attack',
        setup: 'Pick the best name for what is described.',
        steps: rows.map(([name, desc, group]) => {
            // Level 1: wrong options come from other groups. From level 2 the confusable look-alikes are included.
            const near = level >= 2 ? (ALIKE[name] ?? []) : [];
            const far = ATTACKS.filter(([n, , g]) => n !== name && !(ALIKE[name] ?? []).includes(n) && (level >= 2 || g !== group)).map((a) => a[0]);
            const wrong = [...shuffled(r, near).slice(0, 2), ...shuffled(r, far)].slice(0, 3);
            return {
                ask: desc,
                kind: 'choice',
                choices: shuffled(r, [name, ...wrong]),
                answer: name,
                why: `${name}. ${desc}`,
                hint: ATTACK_TIP[group],
            } as Step;
        }),
    };
}

/* ------------------------------------------------------------------ risk maths (computed) */

function risk(r: Rng, level: number): Problem {
    const av = pick(r, [20000, 40000, 50000, 80000, 100000, 200000]);
    const ef = pick(r, [10, 20, 25, 40, 50]);
    const aro = pick(r, [0.1, 0.2, 0.5, 1, 2, 4]);
    const sle = (av * ef) / 100;
    const ale = sle * aro;
    const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
    const steps: Step[] = [
        {
            ask: 'Single loss expectancy (SLE), in dollars?',
            kind: 'number',
            answer: String(sle),
            unit: '$',
            hint: 'SLE = asset value × exposure factor.',
            why: `SLE = ${usd(av)} × ${ef}% = ${usd(sle)}: the cost of ONE incident.`,
            traps: { [String(av)]: 'That is the full asset value. Only the exposure factor share is lost per incident.' },
        },
        {
            ask: 'Annualised loss expectancy (ALE), in dollars?',
            kind: 'number',
            answer: String(ale),
            unit: '$',
            hint: 'ALE = SLE × annual rate of occurrence.',
            why: `ALE = ${usd(sle)} × ${aro} = ${usd(ale)} per year.`,
            traps: { [String(sle)]: 'That is the loss for one incident. Multiply by how often it happens per year.' },
        },
    ];
    if (level >= 2) {
        const cost = Math.round((ale * pick(r, [0.4, 0.6, 1.5, 2])) / 100) * 100 || 500;
        const worth = cost < ale;
        steps.push({
            ask: `A control costing ${usd(cost)} a year would remove this risk completely. Purely on the numbers, is it worth buying?`,
            kind: 'choice',
            choices: ['Yes', 'No'],
            answer: worth ? 'Yes' : 'No',
            hint: 'Compare the yearly cost of the control with the yearly loss it prevents.',
            why: worth
                ? `Yes. It costs ${usd(cost)} and prevents ${usd(ale)} of expected loss a year.`
                : `No. It costs ${usd(cost)} a year to prevent only ${usd(ale)} of expected loss.`,
        });
    }
    return {
        skill: 'sec-risk',
        title: 'Risk maths',
        setup: `An asset is worth ${usd(av)}. One incident would destroy ${ef}% of its value (the exposure factor). It is expected to happen ${aro === 1 ? 'once a year' : aro < 1 ? `once every ${1 / aro} years (ARO ${aro})` : `${aro} times a year`}.`,
        steps,
    };
}

/* ------------------------------------------------------------------ subnets (computed) */

export const maskOf = (prefix: number) =>
    [0, 1, 2, 3].map((i) => (prefix >= (i + 1) * 8 ? 255 : prefix <= i * 8 ? 0 : 256 - 2 ** ((i + 1) * 8 - prefix))).join('.');
export function network(ip: number[], prefix: number): { net: string; broadcast: string; hosts: number } {
    const n = ((ip[0] << 24) | (ip[1] << 16) | (ip[2] << 8) | ip[3]) >>> 0;
    const size = 2 ** (32 - prefix);
    const base = Math.floor(n / size) * size;
    const dot = (x: number) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255].join('.');
    return { net: dot(base), broadcast: dot(base + size - 1), hosts: size - 2 };
}
function subnet(r: Rng, level: number): Problem {
    const prefix = level <= 1 ? pick(r, [24, 25, 26, 27, 28]) : pick(r, [22, 23, 25, 26, 27, 28, 29, 30]);
    const ip = [pick(r, [10, 172, 192]), int(r, 16, 31), int(r, 0, 254), int(r, 1, 254)];
    if (ip[0] === 192) ip[1] = 168;
    const n = network(ip, prefix);
    const steps: Step[] = [
        {
            ask: 'How many usable host addresses does this subnet have?',
            kind: 'number',
            answer: String(n.hosts),
            hint: '2^(32 − prefix), minus 2.',
            why: `32 − ${prefix} = ${32 - prefix} host bits, so 2^${32 - prefix} = ${n.hosts + 2} addresses. Take away the network and broadcast addresses: ${n.hosts}.`,
            traps: { [String(n.hosts + 2)]: 'Two addresses cannot be given to hosts: the network address and the broadcast address.' },
        },
        mc(
            r,
            'What is the subnet mask?',
            maskOf(prefix),
            [22, 23, 24, 25, 26, 27, 28, 29, 30].map(maskOf),
            `/${prefix} means the first ${prefix} bits are ones: ${maskOf(prefix)}.`,
            'Each full 8 bits is 255. For the partial octet: 256 − (block size).',
        ),
    ];
    if (level >= 2)
        steps.push(
            mc(
                r,
                'What is the network address?',
                n.net,
                [
                    n.broadcast,
                    ip.join('.'),
                    network(ip, Math.max(prefix - 1, 16)).net,
                    network(ip, 24).net,
                    network([ip[0], ip[1], ip[2], (ip[3] + 64) % 256], prefix).net,
                ],
                `The block size is ${2 ** (32 - prefix)} addresses. Rounding ${ip.join('.')} down to the start of its block gives ${n.net}. The broadcast address is ${n.broadcast}.`,
                'Find the block size, then round the address down to a multiple of it.',
                { [n.broadcast]: 'That is the last address in the block: the broadcast address.' },
            ),
        );
    return { skill: 'sec-subnet', title: 'Subnet maths', setup: `A host has the address ${ip.join('.')}/${prefix}.`, steps };
}

/* ------------------------------------------------------------------ authentication factors */

export const FACTORS: [string, 'Something you know' | 'Something you have' | 'Something you are' | 'Somewhere you are'][] = [
    ['a password', 'Something you know'],
    ['a PIN', 'Something you know'],
    ['a security question', 'Something you know'],
    ['a smart card', 'Something you have'],
    ['a hardware token (key fob)', 'Something you have'],
    ['a code from an authenticator app on your phone', 'Something you have'],
    ['a fingerprint', 'Something you are'],
    ['a retina scan', 'Something you are'],
    ['face recognition', 'Something you are'],
    ['your GPS location', 'Somewhere you are'],
];
function factors(r: Rng): Problem {
    const kinds = ['Something you know', 'Something you have', 'Something you are', 'Somewhere you are'];
    const one = pick(r, FACTORS);
    const pairs = [shuffled(r, FACTORS).slice(0, 2), shuffled(r, FACTORS).slice(0, 2)];
    return {
        skill: 'sec-factors',
        title: 'Authentication factors',
        setup: 'Multifactor authentication (MFA) needs factors of DIFFERENT types.',
        steps: [
            {
                ask: `What type of factor is ${one[0]}?`,
                kind: 'choice',
                choices: kinds,
                answer: one[1],
                why: `${one[0][0].toUpperCase()}${one[0].slice(1)} is ${one[1].toLowerCase()}.`,
                hint: 'Know = in your head. Have = an object. Are = your body.',
            },
            ...pairs.map(([a, b]): Step => {
                const mfa = a[1] !== b[1];
                return {
                    ask: `A login asks for ${a[0]} and ${b[0]}. Is that multifactor authentication?`,
                    kind: 'choice',
                    choices: ['Yes', 'No'],
                    answer: mfa ? 'Yes' : 'No',
                    why: mfa
                        ? `Yes: ${a[1].toLowerCase()} plus ${b[1].toLowerCase()} are two different types.`
                        : `No: both are "${a[1].toLowerCase()}". Two of the same type is still single-factor.`,
                    hint: 'Name the type of each one. Are they the same type?',
                };
            }),
        ],
    };
}

/* ------------------------------------------------------------------ control types */

const CONTROLS: [string, 'Preventive' | 'Detective' | 'Corrective' | 'Deterrent' | 'Compensating', string][] = [
    ['A firewall rule that blocks inbound traffic on port 23', 'Preventive', 'It stops the event before it happens.'],
    ['A lock on the server room door', 'Preventive', 'It stops entry before it happens.'],
    ['An intrusion detection system that raises an alert', 'Detective', 'It notices and reports; it does not block.'],
    ['Reviewing audit logs every morning', 'Detective', 'It finds out what already happened.'],
    ['Restoring a server from backup after an incident', 'Corrective', 'It repairs the damage afterwards.'],
    ['A sign that says "Trespassers will be prosecuted"', 'Deterrent', 'It discourages an attacker but cannot physically stop one.'],
    ['A login banner warning that activity is monitored', 'Deterrent', 'It discourages misuse.'],
    [
        'Extra monitoring and network isolation for an old system that cannot be patched',
        'Compensating',
        'It stands in for the normal control (patching) that cannot be applied.',
    ],
];
function controls(r: Rng): Problem {
    const kinds = ['Preventive', 'Detective', 'Corrective', 'Deterrent', 'Compensating'];
    return {
        skill: 'sec-controls',
        title: 'Control types',
        setup: 'Classify each security control by what it does.',
        steps: shuffled(r, CONTROLS)
            .slice(0, 3)
            .map(
                ([c, kind, why]): Step => ({
                    ask: c,
                    kind: 'choice',
                    choices: kinds,
                    answer: kind,
                    why: `${kind}. ${why}`,
                    hint: 'Preventive stops it. Detective notices it. Corrective fixes it afterwards. Deterrent discourages it. Compensating replaces a control you cannot use.',
                }),
            ),
    };
}

/* ------------------------------------------------------------------ incident response order */

export const IR = ['Preparation', 'Detection', 'Analysis', 'Containment', 'Eradication', 'Recovery', 'Lessons learned'];
const IR_DOES: Record<string, string> = {
    Preparation: 'Writing the response plan and training the team before anything happens',
    Detection: 'An alert shows unusual logins at 3 a.m.',
    Analysis: 'Working out which systems are affected and how the attacker got in',
    Containment: 'Unplugging an infected laptop from the network so the malware cannot spread',
    Eradication: 'Removing the malware and closing the hole it used',
    Recovery: 'Restoring clean systems and putting them back into service',
    'Lessons learned': 'A meeting afterwards to record what went well and what to change',
};
function incident(r: Rng): Problem {
    const i = int(r, 0, IR.length - 2);
    const j = int(r, 1, IR.length - 1);
    const act = pick(r, IR);
    const hint = 'Order: Preparation, Detection, Analysis, Containment, Eradication, Recovery, Lessons learned.';
    return {
        skill: 'sec-incident',
        title: 'Incident response',
        setup: 'The incident response process, in order.',
        steps: [
            mc(r, `Which phase comes right AFTER ${IR[i]}?`, IR[i + 1], IR, `${IR[i]} is followed by ${IR[i + 1]}.`, hint),
            mc(r, `Which phase comes right BEFORE ${IR[j]}?`, IR[j - 1], IR, `${IR[j - 1]} comes before ${IR[j]}.`, hint),
            mc(
                r,
                `${IR_DOES[act]}. Which phase is this?`,
                act,
                IR,
                `${act}. The phases in order: ${IR.join(', ')}.`,
                'Contain = stop the spread. Eradicate = remove the cause. Recover = back to normal.',
                {
                    ...(act === 'Containment'
                        ? { Eradication: 'Disconnecting it stops the spread but the malware is still on the machine. Removing it is eradication.' }
                        : {}),
                    ...(act === 'Eradication'
                        ? { Containment: 'Containment only limits the spread. Removing the malware itself is eradication.' }
                        : {}),
                },
            ),
        ],
    };
}

/* ------------------------------------------------------------------ what does this tool do */

const TOOLS: [string, string][] = [
    ['SIEM', 'Collects logs from many systems in one place and correlates them to raise alerts'],
    ['DLP', 'Stops sensitive data, such as card numbers, from leaving the organisation'],
    ['IDS', 'Watches traffic and raises an alert on suspicious activity, without blocking it'],
    ['IPS', 'Watches traffic and blocks suspicious activity in line'],
    ['WAF', 'Filters web requests to protect a web application from attacks such as SQL injection'],
    ['VPN', 'Creates an encrypted tunnel across an untrusted network'],
    ['EDR', 'Monitors laptops and servers for malicious behaviour and helps respond on the device'],
    ['MFA', 'Requires two or more different types of proof to log in'],
    ['SSO', 'Lets a user log in once and reach many applications'],
    ['PKI', 'The system of certificate authorities and certificates that lets you trust public keys'],
    ['CRL', 'A published list of certificates that have been revoked'],
    ['NAC', 'Checks a device before it is allowed onto the network'],
];
function tools(r: Rng): Problem {
    const rows = shuffled(r, TOOLS).slice(0, 3);
    return {
        skill: 'sec-tools',
        title: 'Security tools',
        setup: 'Match the tool to its job.',
        steps: rows.map(([name, job], i) =>
            i % 2 === 0
                ? mc(
                      r,
                      `${job}. Which is it?`,
                      name,
                      TOOLS.map((t) => t[0]).filter((n) => !(name === 'IDS' && n === 'IPS') && !(name === 'IPS' && n === 'IDS')),
                      `${name}: ${job.toLowerCase()}.`,
                      'Say the letters out in full: what does each word tell you?',
                  )
                : mc(
                      r,
                      `What does ${name} do?`,
                      job,
                      TOOLS.map((t) => t[1]).filter((d) => !((name === 'IDS' || name === 'IPS') && /Watches traffic/.test(d) && d !== job)),
                      `${name}: ${job.toLowerCase()}.`,
                      'Say the letters out in full: what does each word tell you?',
                  ),
        ),
    };
}

/* ------------------------------------------------------------------ skills */

const NOTE = ' (Generated practice, not official CompTIA material.)';
export const SEC_SKILLS: Skill[] = [
    {
        id: 'sec-cia',
        topic: 'sec',
        name: 'CIA triad',
        points: 0,
        make: cia,
        explain:
            'Security goals come in three: confidentiality (only the right people can see it), integrity (it has not been changed), availability (it works when needed).' +
            NOTE,
    },
    {
        id: 'sec-attacks',
        topic: 'sec',
        name: 'Name the attack',
        points: 0,
        make: attacks,
        explain:
            'Exam questions describe a situation and ask for the name of the attack. The details that decide it are who is targeted, through which channel, and what the attacker gets.' +
            NOTE,
    },
    {
        id: 'sec-ports',
        topic: 'sec',
        name: 'Ports',
        points: 0,
        make: ports,
        explain:
            'A port number tells a computer which service a network connection is for. Knowing the defaults lets you read firewall rules and logs, and spot unencrypted protocols.' +
            NOTE,
    },
    {
        id: 'sec-crypto',
        topic: 'sec',
        name: 'Cryptography',
        points: 0,
        make: crypto,
        explain:
            'Symmetric encryption uses one shared secret key (fast). Asymmetric uses a public key and a private key (solves key sharing, enables signatures). Hashing is one-way and proves data has not changed.' +
            NOTE,
    },
    {
        id: 'sec-factors',
        topic: 'sec',
        name: 'Authentication factors',
        points: 0,
        make: factors,
        explain:
            'Proof of identity comes in types: something you know, have, or are (and sometimes where you are). Multifactor means at least two DIFFERENT types.' +
            NOTE,
    },
    {
        id: 'sec-controls',
        topic: 'sec',
        name: 'Control types',
        points: 0,
        make: controls,
        explain: 'Controls are grouped by what they do: prevent, detect, correct, deter, or compensate for a control you cannot use.' + NOTE,
    },
    {
        id: 'sec-incident',
        topic: 'sec',
        name: 'Incident response',
        points: 0,
        make: incident,
        explain: 'Incident response follows a fixed order: prepare, detect, analyse, contain, eradicate, recover, then lessons learned.' + NOTE,
    },
    {
        id: 'sec-tools',
        topic: 'sec',
        name: 'Security tools',
        points: 0,
        make: tools,
        explain: 'Security teams use a small set of tool types again and again. Each acronym names one job.' + NOTE,
    },
    {
        id: 'sec-risk',
        topic: 'sec',
        name: 'Risk maths',
        points: 0,
        make: risk,
        explain:
            'Quantitative risk: SLE (single loss expectancy) = asset value × exposure factor. ALE (annualised loss expectancy) = SLE × ARO (how many times a year it is expected).' +
            NOTE,
    },
    {
        id: 'sec-subnet',
        topic: 'sec',
        name: 'Subnet maths',
        points: 0,
        make: subnet,
        explain:
            'The number after the slash says how many bits name the network. The remaining bits number the hosts: 2^(32 − prefix) addresses, two of which (network and broadcast) cannot be used by hosts.' +
            NOTE,
    },
];
