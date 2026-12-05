import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import Home from './pages/Home.jsx';
import Landing from './pages/Landing.jsx';
import { Login, Register } from './pages/Auth.jsx';
import Speak from './pages/Speak.jsx';
import Captions from './pages/Captions.jsx';
import Gestures from './pages/Gestures.jsx';
import VideoCall from './pages/VideoCall.jsx';
import SoundAlerts from './pages/SoundAlerts.jsx';
import SOS from './pages/SOS.jsx';
import Cards from './pages/Cards.jsx';
import Hospital from './pages/Hospital.jsx';
import Classroom from './pages/Classroom.jsx';
import Assistant from './pages/Assistant.jsx';
import Medical from './pages/Medical.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  return (
    <Routes>
      {/* Public pages: landing, login, register */}
      <Route path="welcome" element={<Landing />} />
      <Route path="login" element={<Login />} />
      <Route path="register" element={<Register />} />

      {/* The project, only after login */}
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="speak" element={<Speak />} />
        <Route path="captions" element={<Captions />} />
        <Route path="gestures" element={<Gestures />} />
        <Route path="call" element={<VideoCall />} />
        <Route path="sound" element={<SoundAlerts />} />
        <Route path="sos" element={<SOS />} />
        <Route path="cards" element={<Cards />} />
        <Route path="hospital" element={<Hospital />} />
        <Route path="classroom" element={<Classroom />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="medical" element={<Medical />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}