const subscribers = new Set();

const HEARTBEAT_MS = 25000;

function write(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function unsubscribe(subscriber) {
  clearInterval(subscriber.heartbeat);
  subscribers.delete(subscriber);
}

function subscribe(res, channels) {
  const subscriber = { res, channels: new Set(channels), heartbeat: null };
  subscribers.add(subscriber);

  write(res, "connected", { channels: [...subscriber.channels], at: new Date().toISOString() });

  subscriber.heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      unsubscribe(subscriber);
    }
  }, HEARTBEAT_MS);

  return () => unsubscribe(subscriber);
}

function publish(channels, event, data) {
  const list = Array.isArray(channels) ? channels : [channels];
  for (const subscriber of [...subscribers]) {
    if (!list.some((channel) => subscriber.channels.has(channel))) continue;
    try {
      write(subscriber.res, event, data);
    } catch {
      unsubscribe(subscriber);
    }
  }
}

function channelCount() {
  return subscribers.size;
}

function shutdownEvents() {
  for (const subscriber of [...subscribers]) {
    clearInterval(subscriber.heartbeat);
    subscriber.res.end();
  }
  subscribers.clear();
}

export { subscribe, unsubscribe, publish, channelCount, shutdownEvents, HEARTBEAT_MS };
export default { subscribe, publish, channelCount, shutdownEvents };
