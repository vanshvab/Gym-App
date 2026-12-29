/* OVERHUMAN — Bluetooth in the iPhone and Android apps: `OverhumanShell.ble`, the interface public/js/data/trainer.js reads
   (docs/team/specs/store-shell.md). Under it: @capacitor-community/bluetooth-le, whose raw bridge speaks hex strings and full
   lower-case UUIDs, and our own RideHold on Android, which keeps a ride alive with the screen off.

   Calls go one at a time: a phone's Bluetooth drops a second one made before the first has answered. */
(function () {
  const P = (window.Capacitor && window.Capacitor.Plugins) || {}, B = P.BluetoothLe;
  if (!B) return;
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const bytes = h => new Uint8Array((String(h || '').match(/[0-9a-f]{2}/gi) || []).map(x => parseInt(x, 16)));
  const android = () => window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android';
  let last = Promise.resolve();
  const one = f => { const p = last.then(f); last = p.catch(function () {}); return p };

  let ready = null, told = null, scanner = null, heard = false;
  const lost = {}, subs = {};
  /* The permission is asked here, the first time. A refusal is asked about again next time: the person may have changed it. */
  function start() {
    if (!ready) ready = one(() => B.initialize({ androidNeverForLocation: true })).catch(function (e) { ready = null; throw e });
    return ready;
  }
  const word = e => /denied|permission/i.test(String(e && e.message || e)) ? 'denied' : 'none';
  async function state() {
    try { await start() } catch (e) { return word(e) }
    try {
      if (!heard) { heard = true; await B.addListener('onEnabledChanged', r => { if (told) told(r.value ? 'on' : 'off') }); await one(() => B.startEnabledNotifications()) }
      return (await one(() => B.isEnabled())).value ? 'on' : 'off';
    } catch (e) { return word(e) }
  }
  window.OverhumanShell = Object.assign(window.OverhumanShell || {}, { ble: {
    state, watch: cb => { told = cb },
    async scan(services, cb) {
      await start();
      if (scanner) await scanner.remove(); scanner = await B.addListener('onScanResult', r => { if (r && r.device) cb({ id: r.device.deviceId, name: r.localName || r.device.name || '', services: r.uuids || r.device.uuids || [] }) });
      await one(() => B.stopLEScan()).catch(function () {});            // one left over: starting a second is refused

      await one(() => B.requestLEScan({ services, allowDuplicates: false }));
    },
    async stop() { await one(() => B.stopLEScan()).catch(function () {}); if (scanner) { const s = scanner; scanner = null; await s.remove() } },
    async connect(id, gone) {
      await start();
      await one(() => B.getDevices({ deviceIds: [id] }));               // after a restart the phone has to be reminded of a device before it can be connected
      if (lost[id]) await lost[id].remove();
      lost[id] = await B.addListener('disconnected|' + id, gone);
      await one(() => B.connect({ deviceId: id, timeout: 10000 }));
      return (await one(() => B.getServices({ deviceId: id }))).services.map(s => s.uuid.toLowerCase());
    },
    async close(id) {
      if (lost[id]) { const l = lost[id]; delete lost[id]; await l.remove() }
      for (const k of Object.keys(subs)) if (k.split('|')[1] === id) { await subs[k].remove(); delete subs[k] }
      await one(() => B.disconnect({ deviceId: id }));
    },
    read: (id, service, characteristic) => one(() => B.read({ deviceId: id, service, characteristic })).then(r => bytes(r.value)),
    write: (id, service, characteristic, b) => one(() => B.write({ deviceId: id, service, characteristic, value: hex(b) })),
    async notify(id, service, characteristic, cb) {
      const k = 'notification|' + id + '|' + service + '|' + characteristic;
      if (subs[k]) await subs[k].remove();
      subs[k] = await B.addListener(k, r => cb(bytes(r && r.value)));
      await one(() => B.startNotifications({ deviceId: id, service, characteristic }));
    },
    settings: () => { const go = () => B.openAppSettings(); (android() ? B.isEnabled().then(r => r.value ? go() : B.openBluetoothSettings(), go) : go()).catch(function () {}) },
    hold: (on, words) => P.RideHold && android() ? (on ? P.RideHold.start(words) : P.RideHold.stop()) : Promise.resolve(),   // the iPhone needs only its background mode
  } });
})();
