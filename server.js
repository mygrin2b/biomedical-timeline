require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const keywordsRouter  = require('./routes/keywords');
const timelineRouter  = require('./routes/timeline');
const schedulerRouter = require('./routes/scheduler');

app.use('/api/keywords', keywordsRouter);
app.use('/api/timeline', timelineRouter);

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => {
  console.log('\n🧬 BioTrack ▶  http://localhost:' + PORT);
  console.log('   Model : ' + (process.env.MOONSHOT_MODEL || 'moonshot-v1-32k'));
  console.log('   Data  : ' + path.join(__dirname, 'data') + '\n');
  schedulerRouter.start();
});
