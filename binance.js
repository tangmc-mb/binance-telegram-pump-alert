const WebSocket = require('ws');
const { sendMessage } = require('./telegram');
const { THRESHOLD_PERCENT } = require('./config');

const priceHistory = {};  // 存储每个币的历史价格

function listenToPumpCoins() {
  const ws = new WebSocket('wss://stream.binance.com:9443/ws/!miniTicker@arr');

  ws.on('message', (data) => {
    const now = Date.now();
    const tickers = JSON.parse(data); // 所有币种的价格列表

    tickers.forEach(ticker => {
      const symbol = ticker.s;
      const price = parseFloat(ticker.c);

      if (!priceHistory[symbol]) priceHistory[symbol] = [];
      priceHistory[symbol].push({ time: now, price });

      // 清除超过1分钟的数据
      priceHistory[symbol] = priceHistory[symbol].filter(p => now - p.time <= 60000);

      const old = priceHistory[symbol].find(p => now - p.time >= 30000); // 30秒前的价格
      if (old) {
        const change = (price - old.price) / old.price;
        if (change >= THRESHOLD_PERCENT) {
          const timeStr = new Date().toTimeString().split(' ')[0];
          const msg = `【${symbol}】【急速拉升】\n价格：${price.toFixed(2)}, 半分钟上涨${(change * 100).toFixed(2)}%\n${timeStr}`;
          sendMessage(msg);
          priceHistory[symbol] = []; // 防止重复推送
        }
      }
    });
  });

  ws.on('error', (err) => {
    console.error("WebSocket出错", err);
  });

  ws.on('close', () => {
    console.log("连接关闭，5秒后重连...");
    setTimeout(listenToPumpCoins, 5000);
  });
}

module.exports = { listenToPumpCoins };
