# DigiTrace: Investigator Login

## Naya project chala kar dekhna
    npm install
    npm run dev
Browser: http://localhost:5173/investigator/login

## Apne existing project mein daalna
1. `src/auth`, `src/services`, `src/components`, `src/pages` copy karo (same naam ki file ho to pehle check karo).
2. `npm install react-router-dom` (agar pehle se nahi hai).
3. Apne router mein `src/App.jsx` wale do investigator routes add karo.
4. Landing page ke button mein:

       const navigate = useNavigate();
       <button onClick={() => navigate('/investigator/login')}>Continue as Investigator</button>

## Backend se kya chahiye
- `POST http://localhost:5000/api/auth/login` with `{ investigatorId, password }`
- Success: `{ "token": "<jwt>", "role": "investigator", "name": "..." }`
- CORS mein frontend ka origin allow karo (http://localhost:5173).
- Har investigator API par backend khud token aur role verify kare. Frontend ka check sirf UI ke liye hai.

## Samajhne ke liye is order mein padho
1. `services/api.js`  - request kaise jaati hai
2. `pages/InvestigatorLogin.jsx` (handleSubmit) - validation, role check, errors
3. `auth/auth.js` aur `auth/ProtectedRoute.jsx` - token aur protected page

## Notes
- Forgot Password ki API contract mein nahi hai, isliye sirf message dikhta hai.
- Remember Me sirf Investigator ID yaad rakhta hai.
