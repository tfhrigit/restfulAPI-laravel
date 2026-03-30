<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Administrator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class AuthController extends Controller
{
    private function validateRequest(Request $request, array $rules)
    {
        $validator = Validator::make($request->all(), $rules);

        if ($validator->fails()) {
            $violations = [];
            foreach ($validator->errors()->toArray() as $field => $messages) {
                $violations[$field] = ['message' => $messages[0]];
            }

            return response()->json([
                'status' => 'invalid',
                'message' => 'Request body is not valid.',
                'violations' => $violations
            ], 400);
        }

        return null;
    }

    public function signUp(Request $request)
    {
        $error = $this->validateRequest($request, [
            'username' => 'required|unique:users,username|min:4|max:60',
            'password' => 'required|min:5|max:20',
        ]);

        if ($error) return $error;

        $user = User::create([
            'username' => $request->username,
            'password' => $request->password,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'token' => $token
        ], 201);
    }

    public function signIn(Request $request)
    {
        $error = $this->validateRequest($request, [
            'username' => 'required|min:4|max:60',
            'password' => 'required|min:5|max:20',
        ]);

        if ($error) return $error;

        // Check in Users and Administrators
        $user = User::where('username', $request->username)->first();
        if (!$user) {
            $user = Administrator::where('username', $request->username)->first();
        }

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'status' => 'invalid',
                'message' => 'Wrong username or password'
            ], 401);
        }

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'token' => $token
        ], 200)->cookie('token', $token, 1440, '/', null, false, false, false, 'Lax');
    }

    public function user(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'status' => 'success',
            'user' => $user,
        ], 200);
    }

    public function signOut(Request $request)
    {
        $user = $request->user();
        if ($user && $user->currentAccessToken()) {
            $user->currentAccessToken()->delete();
        }

        return response()->json([
            'status' => 'success'
        ], 200)->cookie('token', '', -1, '/', null, false, false, false, 'Lax');
    }
}
