# Arroword 2.0 - Development Environment

## 🎯 Project Overview

This is the development environment for Arroword 2.0, featuring a dynamic canvas architecture for creating custom-shaped Swedish crossword puzzles.

## 🏗️ Architecture

### Dynamic Canvas System
- **Canvas**: Dynamic container that expands as users select cells
- **Grid**: User-selected cells within the canvas that form the playable area
- **Storage**: Sparse storage using `Map<string, Cell>` (only stores actual cells)
- **Bounds**: Automatically calculated from existing cells (no fixed size)

## 📁 Project Structure

```
v2.0/
├── web/                 # React web application
├── backend/             # Node.js API server
├── shared/              # Common utilities and types
├── docs/                # Documentation
└── README.md           # This file
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- Git

### Development Setup
```bash
# Install dependencies
cd web && npm install
cd ../backend && npm install

# Start development servers
npm run dev:web      # Start web app
npm run dev:backend  # Start API server
```

## 🔧 Core Features

### Grid Construction
- **Cell Selection Tool**: Click and drag to select individual cells for custom shapes
- **Playable Area Definition**: Create any custom grid shape by selecting cells
- **Dynamic Canvas**: Canvas automatically grows/shrinks with selection

### Word Placement
- **Letter Placement**: Place individual letters in cells
- **Word Direction Control**: Set EAST (horizontal) and SOUTH (vertical) directions
- **Word Intersection Management**: Handle intersecting words
- **Word Validation**: Validate Swedish words in real-time

### Export & Distribution
- **PDF Export**: Print-ready puzzle layouts
- **JSON Export**: Structured data for other applications
- **Image Export**: Generate PNG/JPG images
- **Print Layout**: Optimize for physical printing

## 📋 Development Status

- [ ] Project setup and architecture
- [ ] Dynamic canvas implementation
- [ ] Cell selection tools
- [ ] Word placement system
- [ ] Clue management
- [ ] Export functionality
- [ ] Testing and optimization

## 🔗 Related Documentation

- [Main README-v2.0.md](../README-v2.0.md) - Complete project overview
- [Architecture Decisions](./docs/architecture.md) - Technical decisions
- [API Documentation](./docs/api.md) - Backend API reference

---

**Note**: This is a development branch. The main v1.0 code remains on the `main` branch.
