import React from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { C, F } from '../../src/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.brand,
        tabBarInactiveTintColor: C.onSurfaceTertiary,
        tabBarStyle: {
          position: 'absolute',
          borderTopWidth: 1,
          borderTopColor: C.border,
          backgroundColor: Platform.OS === 'web' ? 'rgba(12,12,14,0.95)' : 'transparent',
          elevation: 0,
        },
        tabBarBackground: () =>
          Platform.OS === 'web' ? null : (
            <BlurView intensity={60} tint="dark" style={{ flex: 1, backgroundColor: 'rgba(12,12,14,0.8)' }} />
          ),
        tabBarLabelStyle: { fontFamily: F.medium, fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Översikt',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: 'Projekt',
          tabBarIcon: ({ color, size }) => <Ionicons name="business-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="time"
        options={{
          title: 'Tid',
          tabBarIcon: ({ color, size }) => <Ionicons name="time-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="trips"
        options={{
          title: 'Körjournal',
          tabBarIcon: ({ color, size }) => <Ionicons name="car-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="economy"
        options={{
          title: 'Ekonomi',
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
