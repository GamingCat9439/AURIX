const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("aurix", {
  invoke: (type, data = null) => ipcRenderer.invoke("aurix", type, data),
  on: (callback) => {
    const handler = (_, type, value) => callback(type, value);
    ipcRenderer.on("event", handler);
    return () => ipcRenderer.removeListener("event", handler);
  },
});
