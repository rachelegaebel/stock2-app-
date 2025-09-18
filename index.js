const express = require('express');
const path = require('path');
const axios = require('axios');
const NodeCache = require('node-cache');

const app = express();
const port = 3000;
const API_KEY = 'F2JHNHZ2JHAWTKOA';
const cache = new NodeCache({ stdTTL: 86400 }); // Cache for 24 hours

// Serve static files
app.use(express.static('public'));
app.use(express.json());

// S&P 500 symbols (abbreviated list for demo)
const SP500_SYMBOLS = [
  'AAPL', 'MSFT', 'AMZN', 'GOOGL', 'META', 
  'TSLA', 'NVDA', 'JPM', 'V', 'PG',
  'UNH', 'HD', 'BAC', 'MA', 'XOM',
  'DIS', 'CSCO', 'VZ', 'NFLX', 'ADBE',
  'INTC', 'CRM', 'CMCSA', 'PFE', 'KO'
];

// Get list of symbols
app.get('/api/symbols', (req, res) => {
  res.json(SP500_SYMBOLS);
});

// Get stock data
app.get('/api/stock/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const cacheKey = `stock_${symbol}`;
    
    // Check if data is in cache
    const cachedData = cache.get(cacheKey);
    if (cachedData) {
      console.log(`Serving cached data for ${symbol}`);
      return res.json(cachedData);
    }
    
    // Fetch from Alpha Vantage if not in cache
    console.log(`Fetching new data for ${symbol}`);
    const response = await axios.get(
      `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=full&apikey=${API_KEY}`
    );
    
    if (response.data['Error Message']) {
      return res.status(404).json({ error: response.data['Error Message'] });
    }
    
    const timeSeriesData = response.data['Time Series (Daily)'];
    if (!timeSeriesData) {
      return res.status(404).json({ error: 'No data available for this symbol' });
    }
    
    // Process data - get last year's worth of data
    const dates = Object.keys(timeSeriesData).sort().reverse().slice(0, 365);
    const stockData = dates.map(date => ({
      date,
      close: parseFloat(timeSeriesData[date]['4. close'])
    }));
    
    // Calculate 20-day and 50-day SMA
    const sma20Data = calculateSMA(stockData, 20);
    const sma50Data = calculateSMA(stockData, 50);
    
    // Calculate 14-day RSI
    const rsiData = calculateRSI(stockData, 14);
    
    const result = {
      symbol,
      stockData,
      sma20Data,
      sma50Data,
      rsiData
    };
    
    // Store in cache
    cache.set(cacheKey, result);
    
    res.json(result);
  } catch (error) {
    console.error('Error fetching stock data:', error.message);
    res.status(500).json({ error: 'Failed to fetch stock data' });
  }
});

// Calculate Simple Moving Average
function calculateSMA(data, period) {
  const smaData = [];
  
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      // Not enough data points yet
      smaData.push({ date: data[i].date, sma: null });
    } else {
      // Calculate SMA for this point
      let sum = 0;
      for (let j = 0; j < period; j++) {
        sum += data[i - j].close;
      }
      const sma = sum / period;
      smaData.push({ date: data[i].date, sma });
    }
  }
  
  return smaData;
}

// Calculate Relative Strength Index (RSI)
function calculateRSI(data, period = 14) {
  const rsiData = [];
  
  // Need at least period + 1 data points to calculate first RSI
  if (data.length <= period) {
    return data.map(item => ({ date: item.date, rsi: null }));
  }
  
  // Calculate price changes
  const changes = [];
  for (let i = 1; i < data.length; i++) {
    changes.push(data[i - 1].close - data[i].close); // Note: data is in reverse chronological order
  }
  
  // Calculate initial average gain and loss
  let gainSum = 0;
  let lossSum = 0;
  
  for (let i = 0; i < period; i++) {
    if (changes[i] >= 0) {
      gainSum += changes[i];
    } else {
      lossSum += Math.abs(changes[i]);
    }
  }
  
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  
  // Calculate RSI for the first point where we have enough data
  let rs = avgGain / (avgLoss === 0 ? 0.001 : avgLoss); // Avoid division by zero
  let rsi = 100 - (100 / (1 + rs));
  
  // Add null RSI values for the initial points where we don't have enough data
  for (let i = 0; i < period; i++) {
    rsiData.push({ date: data[i].date, rsi: null });
  }
  
  // Add the first calculated RSI value
  rsiData.push({ date: data[period].date, rsi });
  
  // Calculate RSI for the remaining points using the smoothed method
  for (let i = period + 1; i < data.length; i++) {
    const change = data[i - 1].close - data[i].close;
    const gain = change >= 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;
    
    // Use the smoothed method (Wilder's method)
    avgGain = ((avgGain * (period - 1)) + gain) / period;
    avgLoss = ((avgLoss * (period - 1)) + loss) / period;
    
    rs = avgGain / (avgLoss === 0 ? 0.001 : avgLoss); // Avoid division by zero
    rsi = 100 - (100 / (1 + rs));
    
    rsiData.push({ date: data[i].date, rsi });
  }
  
  return rsiData;
}

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
  console.log(`Stock2-app running at http://localhost:${port}`);
});