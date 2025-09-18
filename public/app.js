document.addEventListener('DOMContentLoaded', () => {
  const stockSelect = document.getElementById('stock-select');
  const loadBtn = document.getElementById('load-btn');
  const loadingIndicator = document.getElementById('loading');
  const stockNameElement = document.getElementById('stock-name');
  const stockInfoElement = document.getElementById('stock-info');
  
  let stockChart = null;
  let rsiChart = null;
  
  // Load S&P 500 symbols
  async function loadSymbols() {
    try {
      loadingIndicator.style.display = 'block';
      const response = await fetch('/api/symbols');
      const symbols = await response.json();
      
      symbols.forEach(symbol => {
        const option = document.createElement('option');
        option.value = symbol;
        option.textContent = symbol;
        stockSelect.appendChild(option);
      });
    } catch (error) {
      console.error('Error loading symbols:', error);
      alert('Failed to load stock symbols. Please try again later.');
    } finally {
      loadingIndicator.style.display = 'none';
    }
  }
  
  // Load stock data
  async function loadStockData(symbol) {
    try {
      loadingIndicator.style.display = 'block';
      stockNameElement.textContent = `Loading data for ${symbol}...`;
      
      const response = await fetch(`/api/stock/${symbol}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch stock data');
      }
      
      const data = await response.json();
      displayStockData(data);
    } catch (error) {
      console.error('Error loading stock data:', error);
      stockNameElement.textContent = `Error: ${error.message}`;
      stockInfoElement.innerHTML = '';
      if (stockChart) {
        stockChart.destroy();
        stockChart = null;
      }
      if (rsiChart) {
        rsiChart.destroy();
        rsiChart = null;
      }
    } finally {
      loadingIndicator.style.display = 'none';
    }
  }
  
  // Display stock data and chart
  function displayStockData(data) {
    const { symbol, stockData, sma20Data, sma50Data, rsiData } = data;
    
    // Update stock name
    stockNameElement.textContent = symbol;
    
    // Display stock info
    const latestData = stockData[0];
    const oldestData = stockData[stockData.length - 1];
    const priceChange = latestData.close - stockData[1].close;
    const percentChange = (priceChange / stockData[1].close) * 100;
    
    stockInfoElement.innerHTML = `
      <div class="info-card">
        <h3>Latest Close</h3>
        <p>$${latestData.close.toFixed(2)}</p>
      </div>
      <div class="info-card">
        <h3>Daily Change</h3>
        <p style="color: ${priceChange >= 0 ? 'green' : 'red'}">
          ${priceChange >= 0 ? '+' : ''}${priceChange.toFixed(2)} 
          (${percentChange.toFixed(2)}%)
        </p>
      </div>
      <div class="info-card">
        <h3>Period</h3>
        <p>${oldestData.date} to ${latestData.date}</p>
      </div>
    `;
    
    // Create charts
    createChart(stockData, sma20Data, sma50Data);
    createRSIChart(rsiData);
  }
  
  // Create RSI chart
  function createRSIChart(rsiData) {
    const ctx = document.getElementById('rsi-chart').getContext('2d');
    
    // Reverse data for chronological display
    const reversedRsiData = [...rsiData].reverse();
    
    // Prepare data for chart
    const labels = reversedRsiData.map(item => item.date);
    const rsiValues = reversedRsiData.map(item => item.rsi);
    
    // Destroy previous chart if exists
    if (rsiChart) {
      rsiChart.destroy();
    }
    
    // Create new chart
    rsiChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: '14-Day RSI',
            data: rsiValues,
            borderColor: 'rgba(153, 102, 255, 1)',
            backgroundColor: 'rgba(153, 102, 255, 0.2)',
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.1,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            ticks: {
              maxTicksLimit: 12,
              maxRotation: 0
            },
            grid: {
              display: false
            }
          },
          y: {
            min: 0,
            max: 100,
            grid: {
              color: 'rgba(0, 0, 0, 0.05)'
            },
            ticks: {
              stepSize: 25
            }
          }
        },
        plugins: {
          tooltip: {
            mode: 'index',
            intersect: false
          },
          legend: {
            position: 'top'
          }
        },
        interaction: {
          mode: 'nearest',
          axis: 'x',
          intersect: false
        }
      }
    });
    
    // Add horizontal lines for overbought (70) and oversold (30) levels
    const gradient = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
    gradient.addColorStop(0, 'rgba(255, 99, 132, 0.1)');
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0)');
    gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
    gradient.addColorStop(1, 'rgba(75, 192, 192, 0.1)');
    
    // Add text annotations for overbought and oversold levels
    const originalDraw = rsiChart.draw;
    rsiChart.draw = function() {
      originalDraw.apply(this, arguments);
      
      const chartArea = this.chartArea;
      const ctx = this.ctx;
      
      if (!chartArea) {
        return;
      }
      
      // Draw background gradient
      ctx.fillStyle = gradient;
      ctx.fillRect(chartArea.left, chartArea.top, chartArea.right - chartArea.left, chartArea.bottom - chartArea.top);
      
      // Calculate y-positions for the lines
      const yAxis = this.scales.y;
      const overboughtY = yAxis.getPixelForValue(70);
      const oversoldY = yAxis.getPixelForValue(30);
      
      // Draw overbought line
      ctx.beginPath();
      ctx.moveTo(chartArea.left, overboughtY);
      ctx.lineTo(chartArea.right, overboughtY);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 99, 132, 0.5)';
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      
      // Draw oversold line
      ctx.beginPath();
      ctx.moveTo(chartArea.left, oversoldY);
      ctx.lineTo(chartArea.right, oversoldY);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(75, 192, 192, 0.5)';
      ctx.stroke();
      ctx.setLineDash([]);
      
      // Add text labels
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 99, 132, 0.8)';
      ctx.font = '12px Arial';
      ctx.fillText('Overbought (70)', chartArea.left + 5, overboughtY - 10);
      
      ctx.fillStyle = 'rgba(75, 192, 192, 0.8)';
      ctx.fillText('Oversold (30)', chartArea.left + 5, oversoldY + 10);
    };
  }
  
  // Create stock chart
  function createChart(stockData, sma20Data, sma50Data) {
    const ctx = document.getElementById('stock-chart').getContext('2d');
    
    // Reverse data for chronological display
    const reversedStockData = [...stockData].reverse();
    const reversedSma20Data = [...sma20Data].reverse();
    const reversedSma50Data = [...sma50Data].reverse();
    
    // Prepare data for chart
    const labels = reversedStockData.map(item => item.date);
    const closeData = reversedStockData.map(item => item.close);
    const sma20Values = reversedSma20Data.map(item => item.sma);
    const sma50Values = reversedSma50Data.map(item => item.sma);
    
    // Destroy previous chart if exists
    if (stockChart) {
      stockChart.destroy();
    }
    
    // Create new chart
    stockChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Closing Price',
            data: closeData,
            borderColor: 'rgba(75, 192, 192, 1)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)',
            borderWidth: 1,
            pointRadius: 0,
            tension: 0.1
          },
          {
            label: '20-Day SMA',
            data: sma20Values,
            borderColor: 'rgba(255, 99, 132, 1)',
            backgroundColor: 'rgba(255, 99, 132, 0.2)',
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.1
          },
          {
            label: '50-Day SMA',
            data: sma50Values,
            borderColor: 'rgba(54, 162, 235, 1)',
            backgroundColor: 'rgba(54, 162, 235, 0.2)',
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            ticks: {
              maxTicksLimit: 12,
              maxRotation: 0
            },
            grid: {
              display: false
            }
          },
          y: {
            beginAtZero: false,
            grid: {
              color: 'rgba(0, 0, 0, 0.05)'
            }
          }
        },
        plugins: {
          tooltip: {
            mode: 'index',
            intersect: false
          },
          legend: {
            position: 'top'
          }
        },
        interaction: {
          mode: 'nearest',
          axis: 'x',
          intersect: false
        }
      }
    });
  }
  
  // Event listeners
  loadBtn.addEventListener('click', () => {
    const symbol = stockSelect.value;
    if (symbol) {
      loadStockData(symbol);
    } else {
      alert('Please select a stock symbol first');
    }
  });
  
  // Initialize
  loadSymbols();
});