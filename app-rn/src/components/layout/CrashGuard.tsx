// Shared: when something inside breaks while it is drawn, this part says so and can be tried again; the rest of the
// app goes on.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { tr } from '@i18n/useT';
import WButton from '@components/buttons/WButton';
import EmptyState from '@components/feedback/EmptyState';
import { TriangleExclamationPointIcon } from '@components/icons/lucide';

interface Props {
  children: React.ReactNode;
  /** Around a whole page: fills it. */
  page?: boolean;
  /** Stays above the message: the page's header. */
  header?: React.ReactNode;
}

export default class CrashGuard extends React.Component<
  Props,
  { broken: boolean }
> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <View style={this.props.page && styles.page}>
        {this.props.header}
        <EmptyState
          icon={TriangleExclamationPointIcon}
          title={tr('errors.generic')}
          style={this.props.page && styles.message}
        >
          <WButton
            secondary
            label={tr('common.retry')}
            onPress={() => this.setState({ broken: false })}
          />
        </EmptyState>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  message: { flex: 1, justifyContent: 'center' },
});
