// Drawings of the modules: joystick, relay, keypad, stepper motor, clock, IR receiver, remote control and OLED display.
// lib/ui/views.js explains d() and u().
import AS from '../as.js';
import { labelRow, leg, plugRow, screwHoles, txt } from './draw.js';

function showPressedKeys(q, kind, isDown) {
  for (const { id } of AS.parts.get(kind).keys) q('k' + id).setAttribute('opacity', isDown(id) ? 0.45 : 1);
}

export const moduleViews = {
  keypad: {
    d: () =>
      '<path d="M-3 -4L-3 -15M73 -4L73 -15" stroke="none"/><path d="M-4 -16h78v13h-78z" fill="#d9d5c8"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="M${i * 10} -15v12" stroke="#a9a493" stroke-width="2.4"/>`).join('') +
      plugRow(0, 1, 2, 3, 4, 5, 6, 7) +
      '<rect x="-28" y="-140" width="126" height="126" rx="6" fill="#23292d" stroke="#0f1213"/>' +
      AS.parts
        .get('keypad')
        .keys.map(k => {
          const x = k.x * 10,
            y = k.y * 10;
          return `<g data-k="k${k.id}"><rect x="${x}" y="${y}" width="24" height="24" rx="4" fill="${/[A-D*#]/.test(k.id) ? '#c4392f' : '#2f6fb3'}" stroke="#fff" stroke-width="1"/><text x="${x + 12}" y="${y + (k.id === '*' ? 20 : 17)}" font-size="14" font-weight="700" fill="#fff" text-anchor="middle">${k.id}</text></g>`;
        })
        .join(''),
    u(q, st) {
      showPressedKeys(q, 'keypad', id => st.down[id]);
    }
  },
  stepper: {
    d: () =>
      plugRow(0, 1, 2, 3, 5, 6) +
      '<rect x="-15" y="-66" width="90" height="62" rx="3" fill="#1f7a4d" stroke="#155a38"/><rect x="-6" y="-30" width="50" height="13" rx="1.5" fill="#20262a"/>' +
      txt(19, -21, 'ULN2003', 6) +
      [1, 2, 3, 4]
        .map(
          (n, i) =>
            `<circle data-k="g${n}" cx="${i * 13}" cy="-43" r="9" fill="url(#g-red)" opacity="0"/><rect data-k="l${n}" x="${i * 13 - 3}" y="-46" width="6" height="6" rx="1" fill="#e9e4cf"/>${txt(i * 13, -34, String(n), 5)}`
        )
        .join('') +
      labelRow(['IN1', 'IN2', 'IN3', 'IN4', '', '−', '+'], -8, 4.6) +
      '<rect x="50" y="-62" width="20" height="32" rx="2" fill="#f3f4f1" stroke="#b9c1c4"/>' +
      ['#2f6fb3', '#d977a8', '#e8c21b', '#e8781b', '#d5342b']
        .map((c, i) => `<path d="M${53 + i * 3.5} -60V-78" stroke="${c}" stroke-width="2.4"/>`)
        .join('') +
      '<rect x="-16" y="-122" width="92" height="14" rx="7" fill="#aeb7ba" stroke="#7f898d"/><circle cx="-9" cy="-115" r="3" fill="#6d777b"/><circle cx="69" cy="-115" r="3" fill="#6d777b"/><circle cx="30" cy="-115" r="37" fill="#c5ccce" stroke="#8d979b"/><circle cx="30" cy="-115" r="31" fill="#d7dcdd"/><g data-k="h"><path d="M27 -115L30 -143L33 -115z" fill="#f2b705" stroke="#b67e00" stroke-width=".8"/><circle cx="30" cy="-115" r="7" fill="#b98f2d" stroke="#7d5f18"/><path d="M26 -117h8M26 -113h8" stroke="#7d5f18"/></g>' +
      '<text data-k="t" x="30" y="-90" font-size="9" fill="#23292d" text-anchor="middle">0°</text>',
    u(q, st) {
      const a = st.angle || 0;
      q('h').setAttribute('transform', `rotate(${a.toFixed(1)} 30 -115)`);
      q('t').textContent = Math.round(a) + '°';
      for (let i = 0; i < 4; i++) {
        const on = st.on && st.on[i];
        q('l' + (i + 1)).setAttribute('fill', on ? '#ff4a3a' : '#e9e4cf');
        q('g' + (i + 1)).setAttribute('opacity', on ? 0.8 : 0);
      }
    }
  },
  'ir-receiver': {
    d: () =>
      leg(0, 0, 12) +
      leg(10, 0, 12) +
      leg(20, 0, 12) +
      '<circle data-k="g" cx="10" cy="-27" r="24" fill="url(#g-red)" opacity="0"/><rect x="-6" y="-44" width="32" height="34" rx="3" fill="#23282b" stroke="#0f1213"/><path d="M-2 -20v-10a12 12 0 0 1 24 0v10z" fill="#3a4246" stroke="#50585c"/><path d="M3 -31a8 8 0 0 1 7 -6" stroke="#8d979b" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      labelRow(['OUT', 'G', '5V'], -12.4, 4.8, '#dfe4e5'),
    u(q, st) {
      q('g').setAttribute('opacity', st.on ? 0.8 : 0);
    }
  },
  remote: {
    d: () =>
      '<ellipse data-k="g" cx="51" cy="-4" rx="30" ry="16" fill="url(#g-red)" opacity="0"/><rect x="44" y="-5" width="14" height="8" rx="4" fill="#5b2a3a"/><rect width="102" height="244" rx="10" fill="#23292d" stroke="#0f1213"/><rect x="4" y="4" width="94" height="236" rx="7" fill="#f0f0ec"/>' +
      txt(51, 18, 'IR REMOTE', 7, '#50585c', 'font-weight="700"') +
      AS.parts
        .get('remote')
        .keys.map(k => {
          const x = k.x * 10,
            y = k.y * 10,
            fill = k.id === 'OK' ? '#c4392f' : k.id.length > 1 ? '#2f6fb3' : '#33393d';
          return `<g data-k="k${k.id}"><rect x="${x}" y="${y}" width="26" height="24" rx="6" fill="${fill}"/>${txt(x + 13, y + (k.id === '*' ? 20 : 17), k.text, k.id === 'OK' ? 11 : 13, '#fff', 'font-weight="700"')}</g>`;
        })
        .join(''),
    u(q, st) {
      showPressedKeys(q, 'remote', id => st.key === id);
      q('g').setAttribute('opacity', st.busy ? 0.8 : 0);
    }
  },
  joystick: {
    d: () =>
      plugRow(0, 1, 2, 3, 4) +
      '<rect x="-29" y="-113" width="98" height="109" rx="4" fill="#20262a" stroke="#0f1213"/>' +
      screwHoles(-22, 62, -106, -11, 3.6) +
      '<rect x="-14" y="-100" width="68" height="68" rx="6" fill="#3a4246" stroke="#50585c"/><circle cx="20" cy="-66" r="31" fill="#15191b"/><path d="M20 -94l4 5h-8zM20 -38l4 -5h-8zM-8 -66l5 -4v8zM48 -66l-5 -4v8z" fill="#8d979b"/>' +
      '<g data-k="k"><circle cx="20" cy="-66" r="19" fill="#2f363a" stroke="#0c0e0f" stroke-width="1.4"/><circle data-k="cap" cx="20" cy="-66" r="13" fill="#454e53"/><path d="M12 -73a11 11 0 0 1 14 -2" stroke="#8d979b" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>' +
      ['GND', '+5V', 'VRX', 'VRY', 'SW']
        .map(
          (s, i) => `<text transform="translate(${i * 10 + 1.7} -7) rotate(-90)" font-size="5" fill="#fff">${s}</text>`
        )
        .join(''),
    u(q, st, p) {
      q('k').setAttribute(
        'transform',
        `translate(${((p.props.x - 0.5) * 32).toFixed(1)} ${((p.props.y - 0.5) * 32).toFixed(1)})`
      );
      q('cap').setAttribute('r', st.down ? 10.5 : 13);
      q('cap').setAttribute('fill', st.down ? '#f2b705' : '#454e53');
    }
  },
  'relay-module': {
    d: () =>
      plugRow(0, 1, 2, 5, 6, 7) +
      '<rect x="-15" y="-113" width="100" height="109" rx="3" fill="#1f5fa8" stroke="#164679"/><rect x="-6" y="-105" width="82" height="56" rx="3" fill="#2f86c9" stroke="#1b5688"/>' +
      txt(35, -94, 'RELAY 5 V', 7) +
      '<path d="M50 -49v-9M60 -49v-24M70 -49v-9" stroke="#fff" stroke-width="1.8" fill="none"/><circle cx="50" cy="-60" r="2.4" fill="#fff"/><circle cx="70" cy="-60" r="2.4" fill="#fff"/><path data-k="arm" d="M60 -73L50 -60" stroke="#f2b705" stroke-width="3" stroke-linecap="round"/><path d="M2 -78h20v14h-20zM7 -64v-14M12 -64v-14M17 -64v-14" stroke="#fff" stroke-width="1.4" fill="none"/>' +
      '<rect x="43" y="-46" width="34" height="24" rx="2" fill="#2e9b4a"/>' +
      [50, 60, 70].map(x => `<circle cx="${x}" cy="-34" r="4" fill="#c5ccce" stroke="#6d777b"/>`).join('') +
      '<circle data-k="g" cx="10" cy="-34" r="13" fill="url(#g-red)" opacity="0"/><rect data-k="led" x="6" y="-37" width="8" height="6" rx="1" fill="#e9e4cf"/>' +
      txt(24, -32, 'ON', 5.5) +
      labelRow(['5V', 'GND', 'IN', '', '', 'NC', 'COM', 'NO'], -8, 4.4),
    u(q, st) {
      q('arm').setAttribute('d', st.on ? 'M60 -73L70 -60' : 'M60 -73L50 -60');
      q('led').setAttribute('fill', st.want ? '#ff4a3a' : '#e9e4cf');
      q('g').setAttribute('opacity', st.want ? 0.8 : 0);
    }
  },
  ds3231: {
    d: () =>
      plugRow(0, 1, 2, 3) +
      '<rect x="-29" y="-113" width="88" height="109" rx="4" fill="#1f5fa8" stroke="#164679"/>' +
      screwHoles(-22, 52, -106, -11, 3.6) +
      '<circle cx="15" cy="-76" r="29" fill="#15191b"/><g data-k="b"><circle cx="15" cy="-76" r="26" fill="#d7dcdd" stroke="#8d979b"/><path d="M9 -92h12M15 -98v12" stroke="#8d979b" stroke-width="2"/><text x="15" y="-66" font-size="6" fill="#4b5559" text-anchor="middle">3 V</text></g><rect x="-13" y="-103" width="56" height="5" rx="2" fill="#c5ccce" stroke="#8d979b" stroke-width=".6"/>' +
      '<rect x="-20" y="-42" width="70" height="22" rx="2" fill="#20262a"/>' +
      txt(15, -34, 'DS3231', 5.5, '#aeb7ba') +
      '<text data-k="t" x="15" y="-24" font-size="9" fill="#fff" text-anchor="middle" class="mono"></text>' +
      labelRow(['GND', 'VCC', 'SDA', 'SCL'], -8, 3.9),
    u(q, st, p, P, sim) {
      q('b').setAttribute('opacity', p.props.battery ? 1 : 0);
      const t = AS.clock.text(AS.parts.get('ds3231').shown(p, P, !!sim && sim.state !== 'idle').s).slice(11);
      if (q('t').textContent !== t) q('t').textContent = t;
    }
  },
  oled: {
    d: () =>
      '<rect x="-55" y="-10" width="140" height="106" rx="4" fill="#1b4f8f" stroke="#143c6d"/>' +
      screwHoles(-47, 77, -2, 88, 4.5) +
      plugRow(0, 1, 2, 3) +
      labelRow(['GND', 'VCC', 'SCL', 'SDA'], 9.6, 4.2) +
      '<rect x="-52" y="13" width="134" height="69" rx="2" fill="#0b0e10" stroke="#2c3438"/>' +
      // One path for each group of 8 rows, so a change of one group does not draw the others again
      `<g data-k="px" transform="translate(-49 15.5)" fill="#bfe6ff" shape-rendering="crispEdges">${'<path/>'.repeat(8)}</g>`,
    u(q, st, p) {
      if (q.k === st.ver && q.s === st) return;
      q.k = st.ver;
      q.s = st;
      const D = AS.parts.get('oled');
      q('px').setAttribute('opacity', (0.55 + (0.45 * st.contrast) / 255).toFixed(2));
      [...q('px').children].forEach((path, g) => {
        let d = '';
        for (let y = g * 8; y < g * 8 + 8; y++)
          for (let x = 0; x < 128; x++) {
            const from = x;
            while (D.pixel(st, x, y)) x++;
            if (x > from) d += `M${from} ${y}h${x - from}v1h${from - x}z`;
          }
        if (path.d$ !== d) path.setAttribute('d', (path.d$ = d));
      });
    }
  }
};
