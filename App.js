import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView
} from 'react-native';

// Connects React Native dashboard to the Python SQL integration
const API_URL = 'http://localhost:5000';

export default function App() {
  const today = new Date().toISOString().split('T')[0];

  // Register patient state (Rules R8, R9)
  const [regFolder, setRegFolder] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regLang, setRegLang] = useState('zu');

  // Check-in patient state (Rules R1, R2, R3, R4, R5, R10)
  const [checkFolder, setCheckFolder] = useState('');
  const [visitType, setVisitType] = useState('NURSE');

  // Queue & Mark Seen state (Rules R6, R7)
  const [queue, setQueue] = useState([]);
  const [overrideReason, setOverrideReason] = useState('');
  const [statusBanner, setStatusBanner] = useState('');

  // Rule R6: Fetch only WAITING visits sorted with EMERGENCY first
  const fetchQueue = async () => {
    try {
      const res = await fetch(`${API_URL}/queue?visit_date=${today}`);
      const data = await res.json();
      setQueue(data.queue || []);
    } catch (err) {
      setStatusBanner('Cannot connect to Python backend.');
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  // Rules R8 & R9: Register patient (refuses blank name or invalid language)
  const handleRegister = async () => {
    try {
      const res = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folder_number: regFolder,
          full_name: regName,
          phone: regPhone,
          language: regLang,
        }),
      });
      const data = await res.json();
      setStatusBanner(data.message);
      if (data.success) {
        setRegFolder('');
        setRegName('');
        setRegPhone('');
      }
    } catch (err) {
      setStatusBanner('Network error contacting Python server.');
    }
  };

  // Rules R1-R5 & R10: Check in patient (enforces nurse capacity=90, no duplicate waiting, sequential queue #)
  const handleCheckIn = async () => {
    try {
      const res = await fetch(`${API_URL}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folder_number: checkFolder,
          visit_type: visitType,
          visit_date: today,
        }),
      });
      const data = await res.json();
      setStatusBanner(data.message);
      if (data.success) {
        setCheckFolder('');
        fetchQueue();
      }
    } catch (err) {
      setStatusBanner('Network error contacting Python server.');
    }
  };

  // Rule R7: Mark seen (first visit needs no reason; out-of-order requires non-blank reason)
  const handleMarkSeen = async (visitId) => {
    try {
      const res = await fetch(`${API_URL}/seen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visit_id: visitId,
          visit_date: today,
          reason: overrideReason,
        }),
      });
      const data = await res.json();
      setStatusBanner(data.message);
      if (data.success) {
        setOverrideReason('');
        fetchQueue();
      }
    } catch (err) {
      setStatusBanner('Network error contacting Python server.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Sizanani Clinic Check-In ({today})</Text>

      {statusBanner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{statusBanner}</Text>
        </View>
      ) : null}

      {/* Screen Section 1: Register Patient (Rules R8, R9) */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>1. Register Patient</Text>
        <TextInput style={styles.input} placeholder="Folder Number (e.g. SZ1001)" value={regFolder} onChangeText={setRegFolder} />
        <TextInput style={styles.input} placeholder="Full Name" value={regName} onChangeText={setRegName} />
        <TextInput style={styles.input} placeholder="Phone (Optional)" value={regPhone} onChangeText={setRegPhone} />
        <View style={styles.row}>
          {['zu', 'en'].map((lang) => (
            <TouchableOpacity
              key={lang}
              style={[styles.pill, regLang === lang && styles.pillActive]}
              onPress={() => setRegLang(lang)}
            >
              <Text style={regLang === lang ? styles.pillTextActive : styles.pillText}>{lang.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.btn} onPress={handleRegister}>
          <Text style={styles.btnText}>Register Patient</Text>
        </TouchableOpacity>
      </View>

      {/* Screen Section 2: Check In Patient (Rules R1-R5, R10) */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>2. Check In Patient</Text>
        <TextInput style={styles.input} placeholder="Folder Number" value={checkFolder} onChangeText={setCheckFolder} />
        <View style={styles.row}>
          {['NURSE', 'PHARMACY', 'EMERGENCY'].map((type) => (
            <TouchableOpacity
              key={type}
              style={[styles.pill, visitType === type && styles.pillActive]}
              onPress={() => setVisitType(type)}
            >
              <Text style={visitType === type ? styles.pillTextActive : styles.pillText}>{type}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.btn} onPress={handleCheckIn}>
          <Text style={styles.btnText}>Check In</Text>
        </TouchableOpacity>
      </View>

      {/* Screen Section 3: Day's Waiting Queue & Mark Seen (Rules R6, R7) */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>3. Today's Waiting Queue ({queue.length})</Text>
        <TextInput
          style={styles.input}
          placeholder="Override reason (required if calling out of order)"
          value={overrideReason}
          onChangeText={setOverrideReason}
        />
        {queue.length === 0 ? (
          <Text style={styles.empty}>No patients waiting.</Text>
        ) : (
          queue.map((item, idx) => (
            <View key={item.visit_id} style={styles.queueItem}>
              <View>
                <Text style={styles.queueMain}>#{item.queue_number} — {item.full_name} ({item.folder_number})</Text>
                <Text style={styles.queueSub}>{item.visit_type} {idx === 0 ? '(NEXT UP)' : ''}</Text>
              </View>
              <TouchableOpacity style={styles.seenBtn} onPress={() => handleMarkSeen(item.visit_id)}>
                <Text style={styles.btnText}>Mark Seen</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8', padding: 16, paddingTop: 45 },
  header: { fontSize: 20, fontWeight: 'bold', marginBottom: 12, color: '#1b365d' },
  banner: { backgroundColor: '#e0f2fe', padding: 10, borderRadius: 6, marginBottom: 12 },
  bannerText: { color: '#0369a1', fontWeight: '600' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 14, elevation: 2 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, padding: 8, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: '#64748b' },
  pillActive: { backgroundColor: '#1b365d', borderColor: '#1b365d' },
  pillText: { color: '#334155', fontSize: 12 },
  pillTextActive: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  btn: { backgroundColor: '#0284c7', padding: 10, borderRadius: 6, alignItems: 'center' },
  seenBtn: { backgroundColor: '#16a34a', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  btnText: { color: '#fff', fontWeight: 'bold' },
  queueItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#e2e8f0' },
  queueMain: { fontWeight: 'bold', fontSize: 14 },
  queueSub: { fontSize: 12, color: '#64748b' },
  empty: { color: '#94a3b8', fontStyle: 'italic' }
});