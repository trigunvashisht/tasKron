const amqplib = require('amqplib');

const RABBIT_URL = process.env.RABBIT_URL || 'amqp://rabbit';

async function publishToQueue(queue, payload) {
  let conn;
  try {
    conn = await amqplib.connect(RABBIT_URL);
    const ch = await conn.createChannel();
    await ch.assertQueue(queue, { durable: true });
    ch.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), { persistent: true });
    await ch.close();
  } catch (err) {
    console.error('rabbitPublisher error', err);
  } finally {
    if (conn) await conn.close().catch(() => {});
  }
}

module.exports = { publishToQueue };
