<?php
declare(strict_types=1);

require_once __DIR__ . '/../core/ReglaNegocioException.php';
require_once __DIR__ . '/../core/Respuesta.php';
require_once __DIR__ . '/../core/Sesion.php';
require_once __DIR__ . '/../core/Validacion.php';
require_once __DIR__ . '/../repositories/UsuarioRepository.php';

/**
 * Administración de usuarios y roles (solo GESTOR).
 */
final class UsuarioController
{
    private const ROLES = ['ADMINISTRADOR', 'GESTOR', 'MESERO', 'COCINERO', 'CAJERO'];

    private UsuarioRepository $usuarios;

    public function __construct(UsuarioRepository $usuarios)
    {
        $this->usuarios = $usuarios;
    }

    public function listar(): never
    {
        Sesion::exigirRol($this->usuarios, ['GESTOR']);
        Respuesta::ok($this->usuarios->listar());
    }

    public function crear(): never
    {
        Sesion::exigirRol($this->usuarios, ['GESTOR']);

        $datos = Validacion::leerJson();
        $nombre = Validacion::nombreCompleto($datos['nombre'] ?? null);
        $correo = Validacion::correo($datos['correo'] ?? null);
        $usuario = Validacion::nombreUsuario($datos['usuario'] ?? null);
        $password = Validacion::password($datos['password'] ?? null);
        $rol = Validacion::enumeracion($datos['rol'] ?? null, self::ROLES, 'rol');
        $activo = $datos['activo'] ?? true;
        if (!is_bool($activo)) {
            throw new ReglaNegocioException('El campo activo debe ser booleano');
        }

        if ($this->usuarios->existeCorreoOUsuario($correo, $usuario)) {
            throw new ReglaNegocioException('El correo o nombre de usuario ya está registrado', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        Respuesta::creado($this->usuarios->crear($nombre, $correo, $usuario, $hash, $rol, $activo));
    }

    public function actualizar(string $usuarioId): never
    {
        $gestor = Sesion::exigirRol($this->usuarios, ['GESTOR']);
        $objetivoId = Validacion::entero($usuarioId);
        if ($objetivoId <= 0) {
            throw new ReglaNegocioException('Identificador de usuario no válido');
        }
        if ($objetivoId === $gestor['id']) {
            throw new ReglaNegocioException('No puedes modificar tu propio rol ni desactivar tu propia cuenta');
        }

        $datos = Validacion::leerJson();
        $rol = Validacion::enumeracion($datos['rol'] ?? null, self::ROLES, 'rol');
        if (!array_key_exists('activo', $datos) || !is_bool($datos['activo'])) {
            throw new ReglaNegocioException('El campo activo debe ser booleano');
        }

        Respuesta::ok($this->usuarios->actualizarRolYEstado($objetivoId, $rol, $datos['activo']));
    }

    public function restablecerPassword(string $usuarioId): never
    {
        Sesion::exigirRol($this->usuarios, ['GESTOR']);
        $objetivoId = Validacion::entero($usuarioId);
        if ($objetivoId <= 0) {
            throw new ReglaNegocioException('Identificador de usuario no válido');
        }

        $datos = Validacion::leerJson();
        $password = Validacion::password($datos['password'] ?? null);

        $this->usuarios->restablecerPassword($objetivoId, password_hash($password, PASSWORD_DEFAULT));
        Respuesta::sinContenido();
    }
}