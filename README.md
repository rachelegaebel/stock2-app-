# Stock2-App

A web application for visualizing S&P 500 stock data with technical indicators.

## Features

- Select from a list of S&P 500 stock symbols
- Fetch and display one year of closing price data from Alpha Vantage API
- Technical indicators:
  - 20-day Simple Moving Average (SMA)
  - 50-day Simple Moving Average (SMA)
  - 14-day Relative Strength Index (RSI)
- Data caching to reduce API calls
- Responsive, modern UI

## Technology Stack

- Backend: Node.js with Express
- Frontend: Vanilla JavaScript, HTML, CSS
- Charts: Chart.js
- Data Source: Alpha Vantage API

## Installation

1. Clone the repository
2. Install dependencies:
   ```
   npm install
   ```
3. Start the application:
   ```
   npm start
   ```
4. Open your browser and navigate to `http://localhost:3000`

## API Key

The application uses the Alpha Vantage API. The free tier API key is included in the code.

## Screenshots

![Stock2-App Screenshot](https://via.placeholder.com/800x600.png?text=Stock2-App+Screenshot)

## License

MIT