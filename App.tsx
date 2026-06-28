import React, { useState } from 'react';
import HomeScreen, { ToolId } from './screens/HomeScreen';
import ScreenTimeoutScreen from './screens/ScreenTimeoutScreen';

export default function App() {
  const [currentTool, setCurrentTool] = useState<ToolId | null>(null);

  if (currentTool === 'screenTimeout') {
    return <ScreenTimeoutScreen onBack={() => setCurrentTool(null)} />;
  }

  return <HomeScreen onSelectTool={setCurrentTool} />;
}
