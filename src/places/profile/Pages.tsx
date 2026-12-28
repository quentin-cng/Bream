import { Linking, StyleSheet, View } from 'react-native';

import { Card } from '../../look/Card';
import { Press } from '../../look/Press';
import { Badge } from '../../look/Sign';
import { T } from '../../look/T';
import { C } from '../../look/theme';
import { Page } from '../../shell/Page';
import { words } from '../../words';

const { help, why, privacy } = words.profile.pages;

export function Help() {
  return (
    <Page title={words.profile.help}>
      {help.map(([icon, head, text]) => (
        <View key={head} style={styles.line}>
          <Badge of={icon} colour={C.green} ground={C.steps.pale} size={44} />
          <View style={styles.words}><T as="h3">{head}</T><T soft>{text}</T></View>
        </View>
      ))}
    </Page>
  );
}

/** What walking does for one’s health, each part with where that is written. */
export function Why() {
  return (
    <Page title={words.profile.why}>
      {why.parts.map(([icon, head, text, sources]) => (
        <View key={head} style={styles.line}>
          <Badge of={icon} colour={C.green} ground={C.steps.pale} size={44} />
          <View style={styles.words}>
            <T as="h3">{head}</T>
            <T soft>{text}</T>
            {sources.map(([name, pmid]) => (
              <Press key={pmid} accessibilityRole="link" onPress={() => { Linking.openURL(`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`).catch(() => {}); }} style={styles.source}>
                <T as="small" soft style={styles.link}>{name}</T>
              </Press>
            ))}
          </View>
        </View>
      ))}
      <Card><T as="small">{why.care}</T></Card>
    </Page>
  );
}

export function Privacy() {
  return (
    <Page title={words.profile.privacy}>
      {privacy.map(([head, text]) => (
        <View key={head} style={styles.part}><T as="h3">{head}</T><T soft>{text}</T></View>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  part: { gap: 3, marginBottom: 20 },
  line: { flexDirection: 'row', gap: 14, marginBottom: 20, alignItems: 'flex-start' },
  words: { flex: 1, gap: 2 },
  source: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { textDecorationLine: 'underline' },
});
