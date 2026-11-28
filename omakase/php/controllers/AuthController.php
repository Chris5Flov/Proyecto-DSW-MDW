<?php
declare(strict_types=1);

require_once __DIR__ . '/../core/ReglaNegocioException.php';
require_once __DIR__ . '/../core/Respuesta.php';
require_once __DIR__ . '/../core/Sesion.php';
require_once __DIR__ . '/../core/Validacion.php';
require_once __DIR__ . '/../repositories/UsuarioRepository.php';

/**
 * Autenticación y manejo de sesión (login, registro, logout, sesión actual).
 */
final class AuthController
{
    private UsuarioRepository $usuarios;

    public function __construct(UsuarioRepository $usuarios)
    {
        $this->usuarios = $usuarios;
    }

    public function register(): never
    {
        $datos = Validacion::leerJson();
        $nombre = Validacion::nombreCompleto($datos['nombre'] ?? null);
        $correo = Validacion::correo($datos['correo'] ?? null);
        $usuario = Validacion::nombreUsuario($datos['usuario'] ?? null);
        $password = Validacion::password($datos['password'] ?? null);
        if ($password !== (string) ($datos['confirmarPassword'] ?? '')) {
            throw new ReglaNegocioException('Las contraseñas no coinciden');
        }

        if ($this->usuarios->existeCorreoOUsuario($correo, $usuario)) {
            throw new ReglaNegocioException('El correo o nombre de usuario ya está registrado', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        // Registro público: la cuenta queda INACTIVA (rol provisional Mesero) hasta que el Gestor la apruebe y asigne su rol.
        $creado = $this->usuarios->crear($nombre, $correo, $usuario, $hash, 'MESERO', false);
        Respuesta::creado($creado);
    }

    public function login(): never
    {
        $datos = Validacion::leerJson();
        $identificador = Validacion::textoObligatorio(
            $datos['identificador'] ?? null,
            'El usuario o correo electrónico es obligatorio'
        );
        $password = (string) ($datos['password'] ?? '');
        if ($password === '') {
            throw new ReglaNegocioException('La contraseña es obligatoria');
        }

        $usuario = $this->usuarios->buscarPorIdentificador($identificador);
        if ($usuario === null || !password_verify($password, $usuario['password_hash'])) {
            throw new ReglaNegocioException('Credenciales inválidas', 401);
        }
        if (!$usuario['activo']) {
            throw new ReglaNegocioException('Tu cuenta está pendiente de aprobación o fue desactivada. Contacta al Gestor.', 401);
        }

        Sesion::establecerUsuario($usuario['id']);
        unset($usuario['password_hash']);
        Respuesta::ok($usuario);
    }

    public function logout(): never
    {
        Sesion::destruir();
        Respuesta::sinContenido();
    }

    public function me(): never
    {
        $usuario = Sesion::usuarioActual($this->usuarios);
        if ($usuario === null) {
            Respuesta::error(401, 'No hay una sesión activa');
        }
        Respuesta::ok($usuario);
    }
}