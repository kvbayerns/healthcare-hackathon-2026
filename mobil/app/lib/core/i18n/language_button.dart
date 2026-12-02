import 'package:flutter/material.dart';

import 'strings.dart';

/// Umschalter DE/EN für die AppBar bzw. den Login.
class LanguageButton extends StatelessWidget {
  const LanguageButton({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = LanguageScope.controllerOf(context);
    return Tooltip(
      message: S.of(context).switchLanguage,
      child: TextButton.icon(
        onPressed: controller.toggle,
        icon: const Icon(Icons.language, size: 20),
        label: Text(controller.language.code),
      ),
    );
  }
}
