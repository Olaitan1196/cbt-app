import { Platform } from 'react-native';
import * as Application from 'expo-application';
import { supabase } from '../lib/supabase';

// Returns 'required', 'optional' or 'none'.
// Any problem (offline, slow network, missing data) returns 'none',
// so a failed check never blocks a student.
export const checkForUpdate = async () => {
  if (Platform.OS !== 'android') {
    return 'none';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const installed = parseInt(Application.nativeBuildVersion, 10);
    if (!installed) {
      return 'none';
    }

    const { data, error } = await supabase
      .from('app_version')
      .select('latest_version_code, min_version_code')
      .eq('id', 1)
      .abortSignal(controller.signal)
      .single();

    if (error || !data) {
      return 'none';
    }

    if (installed < data.min_version_code) {
      return 'required';
    }

    if (installed < data.latest_version_code) {
      return 'optional';
    }

    return 'none';
  } catch (error) {
    console.log('Version check error:', error);
    return 'none';
  } finally {
    clearTimeout(timer);
  }
};