class CawoodRemoteADB extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display: block; color: var(--primary-text-color); }
        main { max-width: 760px; margin: auto; padding: 24px; }
        label { display: block; margin: 12px 0; }
        input, textarea, button { font: inherit; color: inherit; background: var(--card-background-color); border: 1px solid var(--divider-color); border-radius: 6px; padding: 8px; }
        textarea { display: block; box-sizing: border-box; width: 100%; margin-top: 6px; font-family: monospace; }
        button { cursor: pointer; margin: 0 8px 8px 0; }
        pre { white-space: pre-wrap; overflow-wrap: anywhere; padding: 16px; background: var(--card-background-color); }
      </style>
      <main>
        <h1>Remote ADB</h1>
        <form>
          <label>Wireless debugging connection port
            <input name="port" type="number" min="1024" max="65535" required>
          </label>
          <label>Android shell command<textarea name="command" rows="3" maxlength="4096" spellcheck="false"></textarea></label>
          <button type="submit" value="check">Check connection and UID</button>
          <button type="submit" value="root">Restart ADB as root</button>
          <button type="submit" value="shell">Run command</button>
        </form>
        <pre role="status" aria-live="polite">Enter the connection port shown under Wireless debugging.</pre>
      </main>`;
    const form = root.querySelector("form");
    const portField = form.elements.port;
    portField.value = localStorage.getItem("cawoodRemoteAdbPort") || "";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const output = root.querySelector("pre");
      const buttons = form.querySelectorAll("button");
      buttons.forEach((button) => { button.disabled = true; });
      output.textContent = "Running…";
      try {
        const port = Number(portField.value);
        localStorage.setItem("cawoodRemoteAdbPort", String(port));
        const result = await this.hass.callWS({
          type: "cawood_remote_adb/run",
          port,
          action: event.submitter?.value || "shell",
          command: form.elements.command.value,
        });
        output.textContent = result.output + "\nExit code: " + result.exit_code;
      } catch (error) {
        output.textContent = error.message || String(error);
      } finally {
        buttons.forEach((button) => { button.disabled = false; });
      }
    });
  }
}
customElements.define("cawood-remote-adb", CawoodRemoteADB);
