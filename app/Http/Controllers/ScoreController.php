<?php

namespace App\Http\Controllers;

use App\Models\Game;
use App\Models\Score;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ScoreController extends Controller
{
    public function index($slug)
    {
        $game = Game::where('slug', $slug)->firstOrFail();
        
        $scores = Score::whereHas('version', function($q) use ($game) {
                $q->where('game_id', $game->id);
            })
            ->with('user')
            ->get()
            ->groupBy('user_id')
            ->map(function($userScores) {
                $best = $userScores->sortByDesc('score')->first();
                return [
                    'username' => $best->user->username,
                    'score' => $best->score,
                    'timestamp' => $best->created_at->toIso8601String(),
                ];
            })
            ->sortByDesc('score')
            ->values();

        return response()->json(['scores' => $scores]);
    }

    public function store(Request $request, $slug)
    {
        $game = Game::where('slug', $slug)->firstOrFail();
        $latestVersion = $game->latestVersion;

        if (!$latestVersion) {
            return response()->json(['status' => 'invalid', 'message' => 'No version available for this game'], 400);
        }

        $validator = Validator::make($request->all(), [
            'score' => 'required|numeric'
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'invalid',
                'message' => 'Request body is not valid.',
                'violations' => ['score' => ['message' => 'required']]
            ], 400);
        }

        Score::create([
            'user_id' => $request->user()->id,
            'game_version_id' => $latestVersion->id,
            'score' => $request->score,
        ]);

        return response()->json(['status' => 'success'], 201);
    }
}
