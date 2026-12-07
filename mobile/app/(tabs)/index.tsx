import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Barcode, Camera, Image as ImageIcon, ScanLine } from 'lucide-react-native';
import { analyzeFoodOrDrink } from '../../services/analysisService';

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [barcodeMode, setBarcodeMode] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const cameraRef = useRef<CameraView>(null);
  const scanLockRef = useRef(false);
  const router = useRouter();

  const runAnalysis = async (payload: {
    source: 'camera_photo' | 'barcode';
    barcode?: string;
    imageBase64?: string;
    mimeType?: string;
  }) => {
    setAnalyzing(true);
    setStatusMessage('Checking ingredients, freshness & your health profile...');
    try {
      const response = await analyzeFoodOrDrink(payload);
      router.push(`/result/${response.id}`);
    } catch (err) {
      Alert.alert(
        'Analysis Failed',
        err instanceof Error ? err.message : 'Unable to analyze this item. Please try again.'
      );
    } finally {
      setAnalyzing(false);
      setStatusMessage('');
      setTimeout(() => {
        scanLockRef.current = false;
      }, 1500);
    }
  };

  const handleCapturePhoto = async () => {
    if (!cameraRef.current || analyzing) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.7,
      });
      if (!photo?.base64) {
        Alert.alert('Capture Error', 'Could not read image data.');
        return;
      }
      await runAnalysis({
        source: 'camera_photo',
        imageBase64: photo.base64,
        mimeType: 'image/jpeg',
      });
    } catch (err) {
      Alert.alert('Camera Error', err instanceof Error ? err.message : 'Failed to take photo.');
    }
  };

  const handlePickFromGallery = async () => {
    if (analyzing) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.7,
    });

    if (result.canceled || !result.assets?.[0]?.base64) return;
    const asset = result.assets[0];
    await runAnalysis({
      source: 'camera_photo',
      imageBase64: asset.base64 ?? undefined,
      mimeType: asset.mimeType ?? 'image/jpeg',
    });
  };

  const handleBarcodeScanned = async (result: BarcodeScanningResult) => {
    if (!barcodeMode || analyzing || scanLockRef.current) return;
    scanLockRef.current = true;
    await runAnalysis({
      source: 'barcode',
      barcode: result.data,
    });
  };

  if (!permission) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Camera size={48} color="#059669" />
        <Text style={styles.permissionTitle}>Camera Access Needed</Text>
        <Text style={styles.permissionText}>
          PureBite uses your camera to inspect food freshness, read ingredient labels, and scan
          barcodes.
        </Text>
        <Pressable style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Camera Permission</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={
          barcodeMode
            ? {
                barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr'],
              }
            : undefined
        }
        onBarcodeScanned={barcodeMode ? handleBarcodeScanned : undefined}
      />

      {/* Top Overlay */}
      <View style={styles.topOverlay}>
        <Text style={styles.brandText}>PureBite Scanner</Text>
        <Pressable
          style={[styles.modePill, barcodeMode && styles.modePillActive]}
          onPress={() => setBarcodeMode(!barcodeMode)}
        >
          <Barcode size={16} color={barcodeMode ? '#FFFFFF' : '#0F172A'} />
          <Text style={[styles.modePillText, barcodeMode && styles.modePillTextActive]}>
            {barcodeMode ? 'Barcode Auto-Scan ON' : 'Photo Only'}
          </Text>
        </Pressable>
      </View>

      {/* Center Framing Reticle */}
      <View style={styles.reticleWrapper} pointerEvents="none">
        <View style={styles.reticle}>
          <ScanLine size={28} color="rgba(255,255,255,0.65)" />
        </View>
        <Text style={styles.hintText}>
          Point at a food item, drink, ingredient label, or barcode
        </Text>
      </View>

      {/* Bottom Controls */}
      <View style={styles.bottomControls}>
        <Pressable style={styles.secondaryButton} onPress={handlePickFromGallery} disabled={analyzing}>
          <ImageIcon size={24} color="#FFFFFF" />
          <Text style={styles.secondaryLabel}>Gallery</Text>
        </Pressable>

        <Pressable
          style={[styles.captureOuter, analyzing && styles.captureDisabled]}
          onPress={handleCapturePhoto}
          disabled={analyzing}
        >
          <View style={styles.captureInner} />
        </Pressable>

        <View style={styles.secondaryPlaceholder} />
      </View>

      {/* Loading Overlay */}
      {analyzing && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.loadingText}>{statusMessage}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#F8FAFC',
  },
  permissionTitle: { fontSize: 22, fontWeight: '700', color: '#0F172A', marginTop: 16 },
  permissionText: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 22,
  },
  permissionButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
  },
  permissionButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  topOverlay: {
    position: 'absolute',
    top: 56,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 6,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  modePillActive: {
    backgroundColor: '#059669',
  },
  modePillText: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  modePillTextActive: { color: '#FFFFFF' },
  reticleWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reticle: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.75)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  hintText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  bottomControls: {
    position: 'absolute',
    bottom: 36,
    left: 24,
    right: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 64,
  },
  secondaryLabel: { color: '#FFFFFF', fontSize: 12, marginTop: 4, fontWeight: '500' },
  secondaryPlaceholder: { width: 64 },
  captureOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  captureDisabled: { opacity: 0.5 },
  captureInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15,23,42,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    width: '85%',
  },
  loadingText: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 22,
  },
});
