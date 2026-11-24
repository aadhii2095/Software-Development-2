
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Pug configuration
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'src', 'views'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Home page
app.get('/', (req, res) => {
  res.render('pages/home', {
    title: 'CareerPath'
  });
});

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`CareerPath running at http://localhost:${PORT}`);
});
