<?php
declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

use Ticklt\Http;
use Ticklt\Router;
use Ticklt\Auth;
use Ticklt\Controllers\AuthController;
use Ticklt\Controllers\TasksController;
use Ticklt\Controllers\DepartmentsController;
use Ticklt\Controllers\EmployeesController;
use Ticklt\Controllers\BoardsController;
use Ticklt\Controllers\ProjectsController;
use Ticklt\Controllers\TaskMetaController;

Http::cors();

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    Http::noContent();
}

$router = new Router();

// Auth (public)
$router->post('/auth/register', [AuthController::class, 'register']);
$router->post('/auth/login', [AuthController::class, 'login']);
$router->post('/auth/check-email', [AuthController::class, 'checkEmail']);
$router->post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
$router->post('/auth/reset-password', [AuthController::class, 'resetPassword']);
$router->get('/auth/invites/resolve', [AuthController::class, 'resolveInvite']);
$router->post('/auth/invites/register', [AuthController::class, 'registerFromInvite']);

// Auth (protected)
$router->get('/auth/me', [AuthController::class, 'me'], protected: true);
$router->patch('/auth/me', [AuthController::class, 'updateMe'], protected: true);

// Tasks
$router->get('/tasks', [TasksController::class, 'list'], protected: true);
$router->post('/tasks', [TasksController::class, 'create'], protected: true);
$router->post('/tasks/inbox', [TasksController::class, 'createInbox'], protected: true);
$router->post('/tasks/with-files', [TasksController::class, 'createWithFiles'], protected: true);
$router->post('/tasks/reorder', [TasksController::class, 'reorder'], protected: true);
$router->get('/tasks/{task_id}', [TasksController::class, 'get'], protected: true);
$router->patch('/tasks/{task_id}', [TasksController::class, 'update'], protected: true);
$router->delete('/tasks/{task_id}', [TasksController::class, 'delete'], protected: true);
$router->get('/tasks/{task_id}/files/{file_id}', [TasksController::class, 'getAttachment'], protected: true);

// Departments
$router->get('/departments', [DepartmentsController::class, 'list'], protected: true);
$router->post('/departments', [DepartmentsController::class, 'create'], protected: true);

// Employees
$router->get('/employees', [EmployeesController::class, 'list'], protected: true);
$router->post('/employees', [EmployeesController::class, 'create'], protected: true);
$router->patch('/employees/{employee_id}', [EmployeesController::class, 'update'], protected: true);
$router->patch('/employees/{employee_id}/membership', [EmployeesController::class, 'updateMembership'], protected: true);
$router->delete('/employees/{employee_id}', [EmployeesController::class, 'delete'], protected: true);

// Boards
$router->get('/boards', [BoardsController::class, 'list'], protected: true);
$router->post('/boards', [BoardsController::class, 'create'], protected: true);
$router->get('/boards/{board_id}', [BoardsController::class, 'get'], protected: true);
$router->patch('/boards/{board_id}', [BoardsController::class, 'update'], protected: true);
$router->delete('/boards/{board_id}', [BoardsController::class, 'delete'], protected: true);
$router->post('/boards/{board_id}/columns', [BoardsController::class, 'createColumn'], protected: true);
$router->patch('/boards/columns/{column_id}', [BoardsController::class, 'updateColumn'], protected: true);
$router->delete('/boards/columns/{column_id}', [BoardsController::class, 'deleteColumn'], protected: true);
$router->post('/boards/columns/{column_id}/cards', [BoardsController::class, 'createCard'], protected: true);
$router->patch('/boards/cards/{card_id}', [BoardsController::class, 'updateCard'], protected: true);
$router->delete('/boards/cards/{card_id}', [BoardsController::class, 'deleteCard'], protected: true);

// Projects
$router->get('/projects', [ProjectsController::class, 'list'], protected: true);
$router->post('/projects', [ProjectsController::class, 'create'], protected: true);
$router->patch('/projects/{project_id}', [ProjectsController::class, 'update'], protected: true);
$router->delete('/projects/{project_id}', [ProjectsController::class, 'delete'], protected: true);

// Task meta
$router->get('/task-meta/labels', [TaskMetaController::class, 'listLabels'], protected: true);
$router->post('/task-meta/labels', [TaskMetaController::class, 'createLabel'], protected: true);
$router->patch('/task-meta/labels/{label_id}', [TaskMetaController::class, 'updateLabel'], protected: true);
$router->delete('/task-meta/labels/{label_id}', [TaskMetaController::class, 'deleteLabel'], protected: true);
$router->get('/task-meta/colors', [TaskMetaController::class, 'listColors'], protected: true);
$router->post('/task-meta/colors', [TaskMetaController::class, 'createColor'], protected: true);
$router->patch('/task-meta/colors/{color_id}', [TaskMetaController::class, 'updateColor'], protected: true);
$router->delete('/task-meta/colors/{color_id}', [TaskMetaController::class, 'deleteColor'], protected: true);

$match = $router->match($_SERVER['REQUEST_METHOD'], $_SERVER['REQUEST_URI']);
if ($match === null) {
    Http::error(404, 'Not found');
}

if ($match['protected']) {
    $auth = new Auth($GLOBALS['ticklt_db'], $GLOBALS['ticklt_config']);
    $user = $auth->requireUser();
    $GLOBALS['ticklt_user'] = $user;
}

[$class, $method] = $match['handler'];
call_user_func([$class, $method], $match['params']);

