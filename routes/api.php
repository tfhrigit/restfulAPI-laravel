<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\GameController;
use App\Http\Controllers\ScoreController;
use App\Http\Controllers\AdministratorController;
use App\Http\Middleware\IsAdministrator;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    
    Route::post('auth/signup', [AuthController::class, 'signUp']);
    Route::post('auth/signin', [AuthController::class, 'signIn']);
    
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('auth/signout', [AuthController::class, 'signOut']);
        Route::get('auth/user', [AuthController::class, 'user']);
        
        Route::middleware(IsAdministrator::class)->group(function () {
            Route::get('admins', [AdministratorController::class, 'index']);
            Route::apiResource('users', UserController::class);
        });

        Route::post('games', [GameController::class, 'store']);
        Route::put('games/{slug}', [GameController::class, 'update']);
        Route::delete('games/{slug}', [GameController::class, 'destroy']);
        Route::post('games/{slug}/upload', [GameController::class, 'upload']);
        Route::post('games/{slug}/scores', [ScoreController::class, 'store']);
    });

    Route::get('games', [GameController::class, 'index']);
    Route::get('games/{slug}', [GameController::class, 'show']);
    Route::get('games/{slug}/scores', [ScoreController::class, 'index']);
    
    Route::get('users/{username}', [UserController::class, 'show']);
});
