import 'package:flutter/material.dart';
import 'cashier/cashier_home_screen.dart';
import 'driver/driver_home_screen.dart';
import '../main.dart';

class LoginScreen extends StatefulWidget {
  final String role; // 'kasir' atau 'driver'
  const LoginScreen({super.key, required this.role});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final emailController = TextEditingController();
  final passwordController = TextEditingController();
  bool loading = false;
  String? errorMsg;

  @override
  void dispose() {
    emailController.dispose();
    passwordController.dispose();
    super.dispose();
  }

  Future<void> handleLogin() async {
    final email = emailController.text.trim();
    final password = passwordController.text;

    // Input validation
    if (email.isEmpty) {
      setState(() => errorMsg = 'Email wajib diisi');
      return;
    }
    if (password.isEmpty) {
      setState(() => errorMsg = 'Password wajib diisi');
      return;
    }
    if (!email.contains('@')) {
      setState(() => errorMsg = 'Format email tidak valid');
      return;
    }

    setState(() {
      loading = true;
      errorMsg = null;
    });

    try {
      final res = await supabase.auth.signInWithPassword(
        email: email,
        password: password,
      );

      final userId = res.user?.id;
      if (userId == null) throw Exception('Login gagal');

      // cek role di tabel profiles, harus sesuai sama role yang dipilih
      final profile = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .single();

      if (profile['role'] != widget.role) {
        await supabase.auth.signOut();
        if (mounted) {
          setState(() {
            errorMsg = 'Akun ini bukan akun ${widget.role}. Role akun: ${profile['role']}';
            loading = false;
          });
        }
        return;
      }

      if (!mounted) return;
      if (widget.role == 'kasir') {
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (_) => const CashierHomeScreen()),
        );
      } else {
        Navigator.pushReplacement(context,
          MaterialPageRoute(builder: (_) => const DriverHomeScreen())
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          // Extract a user-friendly error message
          String message = e.toString();
          if (message.contains('Invalid login credentials')) {
            message = 'Email atau password salah';
          } else if (message.contains('Email not confirmed')) {
            message = 'Email belum dikonfirmasi';
          }
          errorMsg = message;
        });
      }
    } finally {
      if (mounted) {
        setState(() {
          loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Login ${widget.role == 'kasir' ? 'Kasir' : 'Driver'}'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            TextField(
              controller: emailController,
              decoration: const InputDecoration(
                labelText: 'Email',
                prefixIcon: Icon(Icons.email_outlined),
              ),
              keyboardType: TextInputType.emailAddress,
              enabled: !loading,
              textInputAction: TextInputAction.next,
            ),
            const SizedBox(height: 12),
            TextField(
              controller: passwordController,
              decoration: const InputDecoration(
                labelText: 'Password',
                prefixIcon: Icon(Icons.lock_outlined),
              ),
              obscureText: true,
              enabled: !loading,
              textInputAction: TextInputAction.done,
              onSubmitted: (_) => handleLogin(),
            ),
            const SizedBox(height: 24),
            if (errorMsg != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(
                  errorMsg!,
                  style: const TextStyle(color: Colors.red),
                  textAlign: TextAlign.center,
                ),
              ),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: loading ? null : handleLogin,
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: loading
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Login'),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
