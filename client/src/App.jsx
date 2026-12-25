
import { Navigate, Route, Routes } from 'react-router'

import LoginPage from './features/auth/LoginPage'
import SignupPage from './features/auth/SignupPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
