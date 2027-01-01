import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';

const CALCULATOR_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Accounting',
  'Economics',
];

const ROWS = [
  ['C', '√', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '='],
];

const OPERATORS = ['÷', '×', '−', '+'];

const START = {
  display: '0',
  stored: null,
  op: null,
  replace: true,
  hasOperand: false,
};

const format = (n) =>
  Number.isFinite(n) ? String(parseFloat(n.toPrecision(10))) : 'Error';

const calculate = (a, b, op) => {
  if (op === '+') return a + b;
  if (op === '−') return a - b;
  if (op === '×') return a * b;
  return a / b;
};

const press = (s, key) => {
  if (key === 'C') return START;

  if (/^[0-9.]$/.test(key)) {
    let display;
    if (s.replace) display = key === '.' ? '0.' : key;
    else if (key === '.' && s.display.includes('.')) return s;
    else if (s.display.length >= 12) return s;
    else display = s.display === '0' && key !== '.' ? key : s.display + key;
    return { ...s, display, replace: false, hasOperand: true };
  }

  if (s.display === 'Error') return s;
  const value = Number(s.display);

  if (key === '√' || key === '%') {
    let result;
    if (key === '√') result = Math.sqrt(value);
    else if (s.op === '+' || s.op === '−') result = (s.stored * value) / 100;
    else result = value / 100;
    const display = format(result);
    if (display === 'Error') return { ...START, display };
    return { ...s, display, replace: true, hasOperand: true };
  }

  if (OPERATORS.includes(key)) {
    let stored = s.stored;
    let display = s.display;
    if (!s.op) stored = value;
    else if (s.hasOperand) {
      stored = calculate(s.stored, value, s.op);
      display = format(stored);
      if (display === 'Error') return { ...START, display };
    }
    return { display, stored, op: key, replace: true, hasOperand: false };
  }

  // equals
  if (!s.op) return { ...s, replace: true };
  return { ...START, display: format(calculate(s.stored, value, s.op)) };
};

export const usesCalculator = (subject) =>
  CALCULATOR_SUBJECTS.includes(subject);

export const CalculatorButton = ({ onPress }) => (
  <TouchableOpacity style={styles.iconButton} onPress={onPress}>
    <Ionicons name="calculator" size={22} color={COLORS.white} />
  </TouchableOpacity>
);

export const CalculatorPanel = ({ onClose }) => {
  const [state, setState] = useState(START);

  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Text style={styles.panelTitle}>Calculator</Text>
        <TouchableOpacity onPress={onClose} hitSlop={10}>
          <Ionicons name="close" size={22} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <Text style={styles.display} numberOfLines={1} adjustsFontSizeToFit>
        {state.display}
      </Text>

      {ROWS.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((key) => (
            <TouchableOpacity
              key={key}
              style={[styles.key, key === '0' && styles.wideKey]}
              onPress={() => setState((s) => press(s, key))}
            >
              <Text style={styles.keyText}>{key}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  iconButton: { padding: 8, marginLeft: 8 },
  panel: {
    position: 'absolute',
    top: 100,
    right: 8,
    width: 232,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 10,
    elevation: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  panelTitle: { color: COLORS.white, fontWeight: 'bold' },
  display: {
    backgroundColor: COLORS.white,
    color: COLORS.textDark,
    borderRadius: 8,
    padding: 8,
    fontSize: 24,
    textAlign: 'right',
    marginBottom: 6,
  },
  row: { flexDirection: 'row', gap: 6, marginTop: 6 },
  key: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  wideKey: { flex: 2.2 },
  keyText: { fontSize: 18, fontWeight: 'bold', color: COLORS.textDark },
});