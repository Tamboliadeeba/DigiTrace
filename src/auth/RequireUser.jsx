import { getSession } from './authService.js';
import { ROUTES } from '../routes.js';

// Wrap protected User Portal pages in this.
export default function RequireUser({ children }) {
  if (getSession()?.role !== 'user') {
    window.location.replace(ROUTES.user);
    return null;
  }
  return children;
}
