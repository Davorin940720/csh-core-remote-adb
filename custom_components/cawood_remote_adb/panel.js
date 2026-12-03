const shortcuts = [
  ["Device details", "getprop ro.product.model; getprop ro.build.version.release"],
  ["Uptime", "uptime"],
  ["Battery", "dumpsys battery"],
  ["Storage", "df -h /data"],
  ["Memory", "head -n 8 /proc/meminfo"],
  ["User apps", "pm list packages -3"],
  ["Recent logs", "logcat -d -t 80"],
  ["Network", "ip -br addr"],
];

class CawoodRemoteADB extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display:block; min-height:100%; background:var(--primary-background-color); color:var(--primary-text-color); }
        * { box-sizing:border-box; }
        main { max-width:1040px; margin:auto; padding:clamp(16px,4vw,40px); }
        header { display:flex; justify-content:space-between; align-items:center; gap:16px; padding-bottom:20px; }
        h1,h2,p { margin:0; }
        h1 { font-size:clamp(27px,5vw,40px); letter-spacing:-.04em; }
        h2 { font-size:17px; margin-bottom:14px; }
        p { color:var(--secondary-text-color); line-height:1.45; margin-top:6px; }
        .grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
        section { padding:18px; border:1px solid var(--divider-color); border-radius:16px; background:var(--card-background-color); min-width:0; }
        .wide { grid-column:1/-1; }
        .fields { display:grid; grid-template-columns:minmax(0,1fr) minmax(95px,.55fr); gap:10px; }
        label { display:block; font-size:13px; font-weight:600; }
        input,textarea { display:block; width:100%; margin:6px 0 12px; border:1px solid var(--divider-color); border-radius:9px; padding:11px; color:inherit; background:var(--primary-background-color); font:inherit; }
        textarea,pre { font-family:ui-monospace,monospace; }
        textarea { resize:vertical; min-height:76px; }
        button { min-height:44px; border:1px solid var(--divider-color); background:transparent; color:inherit; border-radius:9px; padding:8px 12px; font:inherit; cursor:pointer; }
        button.primary { background:var(--primary-color); color:var(--text-primary-color,#fff); border-color:transparent; font-weight:700; }
        button:disabled { opacity:.55; cursor:wait; }
        .actions { display:flex; gap:8px; flex-wrap:wrap; }
        #shortcuts { display:grid; grid-template-columns:repeat(auto-fit,minmax(118px,1fr)); gap:8px; }
        #status { font-size:13px; color:var(--secondary-text-color); text-align:right; }
        pre { margin:0; min-height:80px; max-height:360px; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; background:var(--primary-background-color); padding:14px; border-radius:10px; }
        @media(max-width:680px) { .grid { grid-template-columns:1fr; } }
      </style>
      <main>
        <header><h1>Remote ADB</h1><span id="status">Ready</span></header>
        <div class="grid">
          <section>
            <h2>Tablet connection</h2>
            <form id="connection">
              <div class="fields">
                <label>Tablet IP<input name="host" inputmode="decimal" placeholder="192.168.0.10" required></label>
                <label>Connection port<input name="port" type="number" min="1024" max="65535" required></label>
              </div>
              <div class="actions">
                <button class="primary" value="check">Connect &amp; check UID</button>
                <button value="disconnect">Disconnect</button>
                <button value="root">Restart ADB as root</button>
              </div>
            </form>
          </section>
          <section>
            <h2>Pair a device</h2>
            <form id="pair">
              <div class="fields">
                <label>Pairing port<input name="port" type="number" min="1024" max="65535" required></label>
                <label>Pairing code<input name="code" type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{6}" maxlength="6" required></label>
              </div>
              <button class="primary">Pair device</button>
              <p>Open <strong>Pair device with pairing code</strong> on Android and leave the dialog open while pairing.</p>
            </form>
          </section>
          <section class="wide"><h2>Quick commands</h2><div id="shortcuts"></div></section>
          <section class="wide">
            <h2>Android shell</h2>
            <form id="shell">
              <label>Command<textarea name="command" maxlength="4096" spellcheck="false" placeholder="uptime" required></textarea></label>
              <button class="primary">Run command</button>
            </form>
          </section>
          <section class="wide"><h2>Output</h2><pre id="output" role="status">Use the connection port shown on the main Wireless debugging screen.</pre></section>
        </div>
      </main>`;

    const connection = root.querySelector("#connection");
    const pair = root.querySelector("#pair");
    const shell = root.querySelector("#shell");
    const host = connection.elements.host;
    const port = connection.elements.port;
    const status = root.querySelector("#status");
    const output = root.querySelector("#output");
    host.value = localStorage.getItem("cawoodRemoteAdbHost") || "";
    port.value = localStorage.getItem("cawoodRemoteAdbPort") || "";

    const run = async (action, command) => {
      const pairing = action === "pair";
      if (!host.reportValidity() || (!pairing && !port.reportValidity())) return;
      const message = {
        type: "cawood_remote_adb/run",
        host: host.value.trim(),
        port: (pairing ? pair.elements.port : port).valueAsNumber,
        action,
      };
      if (pairing) {
        message.pairing_code = pair.elements.code.value;
        pair.elements.code.value = "";
      }
      if (command) message.command = command;
      localStorage.setItem("cawoodRemoteAdbHost", message.host);
      if (port.validity.valid) localStorage.setItem("cawoodRemoteAdbPort", port.value);

      const buttons = root.querySelectorAll("button");
      buttons.forEach((button) => { button.disabled = true; });
      status.textContent = "Working…";
      output.textContent = "Running…";
      try {
        const result = await this.hass.callWS(message);
        status.textContent = result.exit_code === 0 ? "Completed" : "Failed";
        const hint = result.exit_code === 0 && pairing
          ? "\nEnter the connection port from the main Wireless debugging screen, then check UID."
          : result.exit_code === 0 && action === "root"
            ? "\nCheck whether Android changed the connection port, then check UID again."
            : "";
        output.textContent = `${result.output}\nExit code: ${result.exit_code}${hint}`;
      } catch (error) {
        status.textContent = "Failed";
        output.textContent = error.message || String(error);
      } finally {
        buttons.forEach((button) => { button.disabled = false; });
      }
    };

    connection.addEventListener("submit", (event) => {
      event.preventDefault();
      run(event.submitter?.value || "check");
    });
    pair.addEventListener("submit", (event) => {
      event.preventDefault();
      run("pair");
    });
    shell.addEventListener("submit", (event) => {
      event.preventDefault();
      run("shell", shell.elements.command.value);
    });
    const shortcutGrid = root.querySelector("#shortcuts");
    for (const [label, command] of shortcuts) {
      const button = document.createElement("button");
      button.textContent = label;
      button.title = command;
      button.addEventListener("click", () => run("shell", command));
      shortcutGrid.append(button);
    }
  }
}

if (!customElements.get("cawood-remote-adb")) {
  customElements.define("cawood-remote-adb", CawoodRemoteADB);
}
