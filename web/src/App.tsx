import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';
import Header from './components/Header.tsx';
import Home from './pages/Home.tsx';
import PuzzleCreator from './pages/PuzzleCreator.tsx';
import PuzzleSolver from './pages/PuzzleSolver.tsx';
import PuzzleLibrary from './pages/PuzzleLibrary.tsx';

function App() {
  return (
    <Router>
      <div className="App">
        <Header />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/create" element={<PuzzleCreator />} />
            <Route path="/solve/:id" element={<PuzzleSolver />} />
            <Route path="/library" element={<PuzzleLibrary />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
