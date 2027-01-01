import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import NetworkBackground from './components/NetworkBackground.jsx';
import './styles/app.css';
import './styles/colors.css';
import './styles/background.css';

createRoot(document.getElementById('root')).render(<BrowserRouter><NetworkBackground /><App /></BrowserRouter>);
