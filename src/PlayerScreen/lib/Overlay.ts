import { Platform, SafeAreaView, View } from 'react-native';

export default Platform.OS === 'ios' ? SafeAreaView : View;
