const channel = new BroadcastChannel("handpick-scheduling");
channel.postMessage(new URLSearchParams(location.search).get("linked"));
channel.close();
window.close();
