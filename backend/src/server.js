const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { PORT, NODE_ENV } = require('./config/env');
const apiV1Routes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan(NODE_ENV === 'production' ? 'combined' : 'dev'));

app.use('/api/v1', apiV1Routes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[Mad Max Gym Membership API] Running on http://localhost:${PORT} (${NODE_ENV})`);
});
