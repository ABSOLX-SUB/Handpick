const success = new URLSearchParams(location.search).get("connected") === "1";
document.querySelector("h2").textContent = success
  ? "Email connected. You can return to Handpick."
  : "Connection canceled or unavailable. Return to Handpick to try again.";
const channel = new BroadcastChannel("hp-email");
channel.postMessage(success);
channel.close();
window.close();
