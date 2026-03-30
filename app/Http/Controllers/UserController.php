<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class UserController extends Controller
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

    public function index()
    {
        $users = User::all();
        return response()->json([
            'totalElements' => $users->count(),
            'content' => $users->map(function($user) {
                return [
                    'username' => $user->username,
                    'last_login_at' => $user->last_login_at ? $user->last_login_at->format('Y-m-d H:i:s') : "",
                    'created_at' => $user->created_at->format('Y-m-d H:i:s'),
                    'updated_at' => $user->updated_at->format('Y-m-d H:i:s'),
                ];
            })
        ]);
    }

    public function store(Request $request)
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

        return response()->json([
            'status' => 'success',
            'username' => $user->username
        ], 201);
    }

    public function show($username)
    {
        $user = User::where('username', $username)->first();
        if (!$user) {
            return response()->json(['status' => 'not-found', 'message' => 'User Not found'], 404);
        }

        return response()->json([
            'username' => $user->username,
            'registeredTimestamp' => $user->created_at->toIso8601String(),
            'authoredGames' => $user->authoredGames->filter(function($game) {
                return $game->versions()->exists();
            })->map(function($game) {
                return [
                    'slug' => $game->slug,
                    'title' => $game->title,
                    'description' => $game->description,
                ];
            })->values(),
            'highscores' => $user->scores()->with('version.game')->get()->groupBy('version.game_id')->map(function($scores) {
                $best = $scores->sortByDesc('score')->first();
                return [
                    'game' => [
                        'slug' => $best->version->game->slug,
                        'title' => $best->version->game->title,
                        'description' => $best->version->game->description,
                    ],
                    'score' => $best->score,
                    'timestamp' => $best->created_at->toIso8601String(),
                ];
            })->values()
        ]);
    }

    public function update(Request $request, $id)
    {
        $user = User::findOrFail($id);
        $error = $this->validateRequest($request, [
            'username' => 'required|min:4|max:60|unique:users,username,' . $id,
            'password' => 'required|min:5|max:20',
        ]);

        if ($error) return $error;

        $user->update([
            'username' => $request->username,
            'password' => $request->password,
        ]);

        return response()->json([
            'status' => 'success',
            'username' => $user->username
        ], 200);
    }

    public function destroy($id)
    {
        $user = User::find($id);
        if (!$user) {
            return response()->json(['status' => 'not-found', 'message' => 'User Not found'], 404);
        }
        $user->delete();
        return response()->noContent();
    }
}
