import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { COLORS } from '../constants/colors';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const CUTOUT_PADDING = 10;
const SCROLL_TOP_OFFSET = 60; // keeps highlighted element from sitting right at the top edge

export default function SpotlightCoachMark({
  visible,
  steps,
  scrollViewRef,
  scrollOffsetRef,
  onFinish,
  onSkip,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [cutout, setCutout] = useState(null); // { x, y, width, height }
  const scrollTimeout = useRef(null);

  useEffect(() => {
    if (visible) {
      setCurrentIndex(0);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !steps || steps.length === 0) return;
    measureStep(currentIndex);

    return () => {
      if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    };
  }, [visible, currentIndex]);

  const measureStep = (index) => {
    const step = steps[index];

    if (!step || !step.ref?.current || !scrollViewRef?.current) {
      goToNextSafely(index);
      return;
    }

    step.ref.current.measure((x, y, width, height, pageX, pageY) => {
      if (!width || !height) {
        goToNextSafely(index);
        return;
      }

      const desiredPageY = SCROLL_TOP_OFFSET;
      const deltaY = pageY - desiredPageY;
      const currentOffset = scrollOffsetRef?.current || 0;
      const newScrollY = Math.max(currentOffset + deltaY, 0);

      scrollViewRef.current.scrollTo({ y: newScrollY, animated: true });

      scrollTimeout.current = setTimeout(() => {
        if (!step.ref.current) {
          goToNextSafely(index);
          return;
        }
        step.ref.current.measure((x2, y2, w2, h2, pageX2, pageY2) => {
          if (!w2 || !h2) {
            goToNextSafely(index);
            return;
          }
          setCutout({ x: pageX2, y: pageY2, width: w2, height: h2 });
        });
      }, 400);
    });
  };

  const goToNextSafely = (fromIndex) => {
    if (fromIndex + 1 < steps.length) {
      setCurrentIndex(fromIndex + 1);
    } else {
      handleFinish();
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < steps.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      handleFinish();
    }
  };

  const handleFinish = () => {
    setCutout(null);
    onFinish && onFinish();
  };

  const handleSkip = () => {
    setCutout(null);
    onSkip && onSkip();
  };

  if (!visible || !steps || steps.length === 0 || !cutout) {
    return null;
  }

  const step = steps[currentIndex];
  const isLastStep = currentIndex === steps.length - 1;

  const cx = cutout.x - CUTOUT_PADDING;
  const cy = cutout.y - CUTOUT_PADDING;
  const cw = cutout.width + CUTOUT_PADDING * 2;
  const ch = cutout.height + CUTOUT_PADDING * 2;

  const spaceBelow = SCREEN_H - (cy + ch);
  const tooltipBelow = spaceBelow > 220;
  const tooltipTop = tooltipBelow
    ? Math.min(cy + ch + 16, SCREEN_H - 260)
    : Math.max(cy - 250, 40);

  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={[styles.dim, { top: 0, left: 0, width: SCREEN_W, height: Math.max(cy, 0) }]} />
      <View style={[styles.dim, { top: cy + ch, left: 0, width: SCREEN_W, height: Math.max(SCREEN_H - (cy + ch), 0) }]} />
      <View style={[styles.dim, { top: cy, left: 0, width: Math.max(cx, 0), height: ch }]} />
      <View style={[styles.dim, { top: cy, left: cx + cw, width: Math.max(SCREEN_W - (cx + cw), 0), height: ch }]} />

      <View
        style={[styles.cutoutBorder, { top: cy, left: cx, width: cw, height: ch }]}
        pointerEvents="none"
      />

      <View style={[styles.tooltip, { top: tooltipTop }]}>
        <View style={styles.tooltipHeader}>
          <Text style={styles.ajasaIcon}>🧙🏾‍♂️</Text>
          <Text style={styles.stepCount}>
            {currentIndex + 1} of {steps.length}
          </Text>
        </View>
        <Text style={styles.tooltipTitle}>{step.title}</Text>
        <Text style={styles.tooltipMessage}>{step.message}</Text>

        <View style={styles.tooltipButtons}>
          <TouchableOpacity onPress={handleSkip}>
            <Text style={styles.skipText}>Skip Tour</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>
              {isLastStep ? "Let's go to class!" : 'Next'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SCREEN_W,
    height: SCREEN_H,
    zIndex: 999,
    elevation: 999,
  },
  dim: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  cutoutBorder: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: COLORS.secondary,
    borderRadius: 14,
  },
  tooltip: {
    position: 'absolute',
    left: 20,
    right: 20,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 18,
    elevation: 6,
  },
  tooltipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  ajasaIcon: { fontSize: 24 },
  stepCount: {
    fontSize: 11,
    color: COLORS.textLight,
    fontWeight: '600',
  },
  tooltipTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.textDark,
    marginBottom: 6,
  },
  tooltipMessage: {
    fontSize: 13,
    color: COLORS.textDark,
    lineHeight: 19,
    marginBottom: 16,
  },
  tooltipButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skipText: {
    fontSize: 13,
    color: COLORS.textLight,
    fontWeight: '600',
  },
  nextButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  nextButtonText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 13,
  },
});