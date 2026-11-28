import React, { useState, useEffect, useRef } from 'react';import {
  StyleSheet,
  View,
  Text,
  ImageBackground,
  TouchableOpacity,
  Platform,
    Animated,
  SafeAreaView,
} from 'react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
const BASE_URL = 'https://dn720308.ca.archive.org/0/items/souvlaki_202305/';
const TRACK_SEVEN = 'https://dn720308.ca.archive.org/0/items/souvlaki_202305/07 - When The Sun Hits.mp3'
const TRACKLIST = [
  { id: '1', title: 'Alison', duration: '3:51', file: `${BASE_URL}01 - Alison.mp3` },
  { id: '2', title: 'Machine Gun', duration: '4:28', file: `${BASE_URL}02 - Machine Gun.mp3` },
  { id: '3', title: '40 Days', duration: '3:16', file: `${BASE_URL}03 - 40 Days.mp3` },
  { id: '4', title: 'Sing', duration: '4:51', file: `${BASE_URL}04 - Sing.mp3` },
  { id: '5', title: 'Here She Comes', duration: '2:49', file: `${BASE_URL}05 - Here She Comes.mp3` },
  { id: '6', title: 'Souvlaki Space Station', duration: '5:58', file: `${BASE_URL}06 - Souvlaki Space Station.mp3` },
  { id: '7', title: 'When the Sun Hits', duration: '4:48', file: `${TRACK_SEVEN}` },
  { id: '8', title: 'Altogether', duration: '3:42', file: `${BASE_URL}08 - Altogether.mp3` },
  { id: '9', title: 'Melon Yellow', duration: '3:53', file: `${BASE_URL}09 - Melon Yellow.mp3` },
  { id: '10', title: 'Dagger', duration: '3:33', file: `${BASE_URL}10 - Dagger.mp3` },
  { id: '11', title: 'Some Velvet Morning', duration: '3:25', file: `${BASE_URL}11 - Some Velvet Morning.mp3` },
  { id: '12', title: 'Good Day Sunshine', duration: '4:00', file: `${BASE_URL}12 - Good Day Sunshine.mp3` },
  { id: '13', title: 'Missing You', duration: '4:26', file: `${BASE_URL}13 - Missing You.mp3` },
  { id: '14', title: 'Country Rain', duration: '3:49', file: `${BASE_URL}14 - Country Rain.mp3` },
];

const formatTime = (millis) => {
  if (!millis) return '0:00';
  const totalSeconds = Math.floor(millis / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
};

const HEART_POSITIONS = [10, 30, 50, 70, 90];

function FloatingHearts({ active }) {
  const progressValues = useRef(
    HEART_POSITIONS.map(() => new Animated.Value(0))
  ).current;

  useEffect(() => {
    if (!active) {
      progressValues.forEach((value) => value.setValue(0));
      return;
    }

    const animations = progressValues.map((progress, index) => {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.delay(index * 300),

          Animated.timing(progress, {
            toValue: 1,
            duration: 1700,
            useNativeDriver: true,
          }),

          Animated.timing(progress, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

      animation.start();
      return animation;
    });

    return () => {
      animations.forEach((animation) => animation.stop());
      progressValues.forEach((value) => value.setValue(0));
    };
  }, [active, progressValues]);

  return (
    <View pointerEvents="none" style={styles.heartsContainer}>
      {progressValues.map((progress, index) => {
        const translateY = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [5, -110],
        });

        const opacity = progress.interpolate({
          inputRange: [0, 0.12, 0.75, 1],
          outputRange: [0, 0.95, 0.5, 0],
        });

        const scale = progress.interpolate({
          inputRange: [0, 0.3, 1],
          outputRange: [0.5, 1, 1.2],
        });

        return (
          <Animated.Text
            key={index}
            style={[
              styles.floatingHeart,
              {
                left: `${HEART_POSITIONS[index]}%`,
                opacity,
                transform: [{ translateY }, { scale }],
                fontSize: 15 + (index % 3) * 4,
              },
            ]}
          >
            ♥
          </Animated.Text>
        );
      })}
    </View>
  );
}

export default function App() {
  const [sound, setSound] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);
  const [durationMillis, setDurationMillis] = useState(0);
const [audioReady, setAudioReady] = useState(false);
const shouldAutoplayRef = useRef(false);
  const currentTrack = TRACKLIST[currentIndex];

  // 1. Configure audio mode once (lets audio play even if // 1. Configure audio before loading tracks
useEffect(() => {
  let active = true;

  const configureAudio = async () => {
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });

      if (active) setAudioReady(true);
    } catch (error) {
      console.error('Audio configuration failed:', error);
    }
  };

  configureAudio();

  return () => {
    active = false;
  };
}, []);

// 2. Load the selected track
useEffect(() => {
  if (!audioReady) return;

  let active = true;
  let loadedSound = null;
  let didAdvance = false;

  const track = TRACKLIST[currentIndex];
  const shouldPlay = shouldAutoplayRef.current;
  shouldAutoplayRef.current = false;

  setSound(null);
  setPositionMillis(0);
  setDurationMillis(0);

  const loadTrack = async () => {
    try {
      let audioUri = encodeURI(track.file);

      // Download the complete MP3 on iOS/Android before playback.
      if (Platform.OS !== 'web') {
        const localUri =
          `${FileSystem.cacheDirectory}souvlaki-${track.id}.mp3`;

        const existing = await FileSystem.getInfoAsync(localUri);

        if (!existing.exists || !existing.size) {
          console.log(`Downloading ${track.title}...`);

          const download = await FileSystem.downloadAsync(
            audioUri,
            localUri
          );

          if (download.status < 200 || download.status >= 300) {
            throw new Error(`Download failed: HTTP ${download.status}`);
          }

          audioUri = download.uri;
        } else {
          audioUri = localUri;
        }

        const info = await FileSystem.getInfoAsync(audioUri);

        if (!info.exists || !info.size) {
          throw new Error('Downloaded audio file is empty.');
        }

        console.log(`Downloaded ${track.title}: ${info.size} bytes`);
      }

      if (!active) return;

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        {
          shouldPlay,
          progressUpdateIntervalMillis: 500,
        },
        (status) => {
          if (!active) return;

          // Do not discard native playback errors.
          if (!status.isLoaded) {
            if (status.error) {
              console.error(
                `PLAYBACK ERROR — ${track.title}:`,
                status.error
              );
              setIsPlaying(false);
            }
            return;
          }

          setPositionMillis(status.positionMillis || 0);
          setDurationMillis(status.durationMillis || 0);
          setIsPlaying(status.isPlaying);

          if (status.didJustFinish && !didAdvance) {
            didAdvance = true;
            shouldAutoplayRef.current = true;

            setCurrentIndex((prev) =>
              (prev + 1) % TRACKLIST.length
            );
          }
        },
        false
      );

      if (!active) {
        await newSound.unloadAsync();
        return;
      }

      loadedSound = newSound;
      setSound(newSound);

      console.log(`READY: ${track.title}`);
    } catch (error) {
      if (!active) return;

      setIsPlaying(false);
      console.error(`TRACK LOAD FAILED — ${track.title}:`, error);
    }
  };

  loadTrack();

  return () => {
    active = false;

    if (loadedSound) {
      loadedSound.unloadAsync().catch(console.error);
    }
  };
}, [audioReady, currentIndex]);

const handlePlayPause = async () => {
  if (!sound) return;

  try {
    const status = await sound.getStatusAsync();

    if (!status.isLoaded) {
      console.error('Cannot play: sound is not loaded', status);
      return;
    }

    if (status.isPlaying) {
      await sound.pauseAsync();
    } else {
      await sound.playAsync();
    }
  } catch (error) {
    console.error('Play/pause failed:', error);
  }
};

const handleNext = () => {
  shouldAutoplayRef.current = true;
  setIsPlaying(true);

  setCurrentIndex((prev) =>
    prev === TRACKLIST.length - 1 ? 0 : prev + 1
  );
};

const handlePrev = () => {
  shouldAutoplayRef.current = true;
  setIsPlaying(true);

  setCurrentIndex((prev) =>
    prev === 0 ? TRACKLIST.length - 1 : prev - 1
  );
};

  // Calculate dynamic progress bar percentage
  const progressPercent =
    durationMillis > 0 ? `${(positionMillis / durationMillis) * 100}%` : '0%';

  return (
    <ImageBackground
      source={require('./background.jpg')}
      style={styles.background}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.overlay}>
        <View style={styles.stardewBox}>
          <View style={styles.innerBorder}>
            {/* Header */}
  <FloatingHearts active={isPlaying} />

  {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.vinylBadge}>
                <Text style={styles.vinylText}>{isPlaying ? '♫' : '❚❚'}</Text>
              </View>
              <View style={styles.titleBlock}>
                <Text style={styles.albumLabel}>SLOWDIVE — SOUVLAKI (1993)</Text>
                <Text style={styles.trackTitle} numberOfLines={1}>
                  {currentIndex + 1}. {currentTrack.title}
                </Text>
              </View>
            </View>

            {/* Live Progress Bar */}
            <View style={styles.progressContainer}>
              <View style={[styles.progressFill, { width: progressPercent }]} />
            </View>

            <View style={styles.timeRow}>
              <Text style={styles.timeText}>{formatTime(positionMillis)}</Text>
              <Text style={styles.timeText}>{formatTime(durationMillis)}</Text>
            </View>

            {/* Controls */}
            <View style={styles.controlsRow}>
              <TouchableOpacity style={styles.pixelBtn} onPress={handlePrev}>
                <Text style={styles.btnText}>|◀</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.pixelBtn, styles.playBtn]}
                onPress={handlePlayPause}
              >
                <Text style={styles.btnText}>
                  {isPlaying ? 'PAUSE' : 'PLAY'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.pixelBtn} onPress={handleNext}>
                <Text style={styles.btnText}>▶|</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-start', padding: 16 },
  stardewBox: {
    backgroundColor: '#E8B878',
    borderWidth: 4,
    borderColor: '#3B1725',
    padding: 3,
    marginTop: 12,
    shadowColor: '#1A0B12',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.9,
    shadowRadius: 0,
    elevation: 6,
  },
  innerBorder: {
    borderWidth: 2,
    borderColor: '#FCE2B6',
    backgroundColor: '#F3CFA0',
    padding: 12,
    position: 'relative',
overflow: 'hidden',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  vinylBadge: {
    width: 44,
    height: 44,
    backgroundColor: '#3B1725',
    borderWidth: 2,
    borderColor: '#E49BE0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  vinylText: { color: '#5EF2F2', fontSize: 20, fontWeight: 'bold' },
  titleBlock: { flex: 1 },
  albumLabel: {
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: 'bold',
    color: '#7A3E26',
  },
  trackTitle: {
    fontFamily: 'monospace',
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2B111A',
    marginTop: 2,
  },
  progressContainer: {
    height: 12,
    backgroundColor: '#5C2C1D',
    borderWidth: 2,
    borderColor: '#3B1725',
    marginBottom: 4,
  },
  progressFill: { height: '100%', backgroundColor: '#E49BE0' },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  timeText: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#5C2C1D',
    fontWeight: 'bold',
  },
  controlsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  pixelBtn: {
    flex: 1,
    backgroundColor: '#D99B52',
    borderWidth: 2,
    borderColor: '#3B1725',
    paddingVertical: 8,
    alignItems: 'center',
  },
  playBtn: { flex: 2, backgroundColor: '#E49BE0' },
  btnText: {
    fontFamily: 'monospace',
    fontSize: 13,
    fontWeight: 'bold',
    color: '#2B111A',
  },
  heartsContainer: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  overflow: 'hidden',
  zIndex: 0,
},

floatingHeart: {
  position: 'absolute',
  bottom: 8,
  color: '#E49BE0',
  fontWeight: 'bold',
  textShadowColor: '#E49BE0',
  textShadowRadius: 5,
},
});
