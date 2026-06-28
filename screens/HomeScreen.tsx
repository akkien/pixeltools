import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { LucideIcon, Timer } from 'lucide-react-native';

export type ToolId = 'screenTimeout';

type Tool = {
  id: ToolId;
  name: string;
  description: string;
  Icon: LucideIcon;
  iconColor: string;
};

const TOOLS: Tool[] = [
  {
    id: 'screenTimeout',
    name: 'Screen Timeout',
    description: 'Auto-adjust screen timeout on a schedule',
    Icon: Timer,
    iconColor: '#2563eb',
  },
];

type Props = { onSelectTool: (id: ToolId) => void };

export default function HomeScreen({ onSelectTool }: Props) {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Pixel Tools</Text>
        <Text style={styles.headerSubtitle}>Pick a tool to get started</Text>
      </View>

      {/* Tool grid */}
      <ScrollView contentContainerStyle={styles.grid}>
        {TOOLS.map(tool => (
          <TouchableOpacity
            key={tool.id}
            style={styles.toolCard}
            onPress={() => onSelectTool(tool.id)}
            activeOpacity={0.75}
          >
            <tool.Icon size={64} color={tool.iconColor} strokeWidth={1.5} />
            <Text style={styles.toolName}>{tool.name}</Text>
            <Text style={styles.toolDesc}>{tool.description}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },

  header: {
    backgroundColor: '#1e293b',
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
    marginTop: 4,
    fontWeight: '400',
  },

  grid: {
    padding: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },

  toolCard: {
    width: '45%',
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },

  toolName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  toolDesc: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 17,
  },
});
