import 'package:flutter/material.dart';

import '../../core/auth/auth_scope.dart';
import '../../core/i18n/language_button.dart';
import '../../core/i18n/strings.dart';
import '../../core/server/server_config.dart';

/// Loginmaske. Kennt nur den [AuthController], nicht den Server dahinter.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, this.serverConfig});

  /// `null` = kein Feld für die Server-Adresse (feste Konfiguration).
  final ServerConfig? serverConfig;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  late final _serverController =
      TextEditingController(text: widget.serverConfig?.url ?? '');
  bool _obscurePassword = true;

  @override
  void dispose() {
    _usernameController.dispose();
    _passwordController.dispose();
    _serverController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final auth = AuthScope.of(context);
    if (auth.isBusy) return;
    FocusScope.of(context).unfocus();

    if (!(_formKey.currentState?.validate() ?? false)) return;
    widget.serverConfig?.update(_serverController.text);

    // Ergebnis wird nicht direkt ausgewertet: der Controller benachrichtigt
    // die UI, die bei Erfolg automatisch auf den Hauptscreen wechselt.
    await auth.signIn(
      _usernameController.text.trim(),
      _passwordController.text,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final auth = AuthScope.of(context);
    final error = auth.errorMessage;
    final s = S.of(context);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        actions: const [LanguageButton(), SizedBox(width: 8)],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: AutofillGroup(
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Image.asset(
                        'web/icons/kvb_status_logo.png',
                        width: 120,
                        height: 120,
                        fit: BoxFit.contain,
                        semanticLabel: s.appTitle,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        s.appTitle,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        s.loginPrompt,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 32),
                      TextFormField(
                        controller: _usernameController,
                        enabled: !auth.isBusy,
                        autofocus: true,
                        autocorrect: false,
                        textInputAction: TextInputAction.next,
                        autofillHints: const [AutofillHints.username],
                        decoration: InputDecoration(
                          labelText: s.username,
                          prefixIcon: const Icon(Icons.person_outline),
                        ),
                        validator: (value) =>
                            (value == null || value.trim().isEmpty)
                                ? s.enterUsername
                                : null,
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _passwordController,
                        enabled: !auth.isBusy,
                        obscureText: _obscurePassword,
                        textInputAction: TextInputAction.done,
                        autofillHints: const [AutofillHints.password],
                        onFieldSubmitted: (_) => _submit(),
                        decoration: InputDecoration(
                          labelText: s.password,
                          prefixIcon: const Icon(Icons.lock_outline),
                          suffixIcon: IconButton(
                            tooltip: _obscurePassword
                                ? s.showPassword
                                : s.hidePassword,
                            icon: Icon(
                              _obscurePassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                            ),
                            onPressed: () => setState(
                              () => _obscurePassword = !_obscurePassword,
                            ),
                          ),
                        ),
                        validator: (value) => (value == null || value.isEmpty)
                            ? s.enterPassword
                            : null,
                      ),
                      if (widget.serverConfig != null) ...[
                        const SizedBox(height: 16),
                        TextFormField(
                          key: const Key('server-field'),
                          controller: _serverController,
                          enabled: !auth.isBusy,
                          autocorrect: false,
                          keyboardType: TextInputType.url,
                          decoration: InputDecoration(
                            labelText: s.server,
                            hintText: widget.serverConfig!.requireHttps
                                ? s.secureServerHint
                                : s.serverHint,
                            prefixIcon: const Icon(Icons.dns_outlined),
                          ),
                          validator: (value) =>
                              ServerConfig.normalize(value ?? '',
                                          requireHttps: widget.serverConfig!.requireHttps) ==
                                      null
                                  ? (widget.serverConfig!.requireHttps
                                      ? s.invalidSecureServer
                                      : s.invalidServer)
                                  : null,
                        ),
                      ],
                      if (error != null) ...[
                        const SizedBox(height: 16),
                        _ErrorBanner(message: s.error(error)),
                      ],
                      const SizedBox(height: 24),
                      FilledButton(
                        onPressed: auth.isBusy ? null : _submit,
                        child: auth.isBusy
                            ? const SizedBox(
                                height: 22,
                                width: 22,
                                child: CircularProgressIndicator(strokeWidth: 2.5),
                              )
                            : Text(s.signIn),
                      ),
                      const SizedBox(height: 24),
                      // Demo-Zugang nur ohne Server; mit Server gilt der KVB-Login.
                      ValueListenableBuilder<TextEditingValue>(
                        valueListenable: _serverController,
                        builder: (context, server, _) => Text(
                          server.text.trim().isEmpty ? s.demoAccess : s.kvbAccess,
                          textAlign: TextAlign.center,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: theme.colorScheme.onSurfaceVariant,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: colors.errorContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline, color: colors.onErrorContainer),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              message,
              style: TextStyle(color: colors.onErrorContainer),
            ),
          ),
        ],
      ),
    );
  }
}
