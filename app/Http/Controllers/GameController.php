<?php

namespace App\Http\Controllers;

use App\Models\Game;
use App\Models\GameVersion;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Storage;

class GameController extends Controller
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

    public function index(Request $request)
    {
        $page = $request->query('page', 0);
        $size = $request->query('size', 10);
        $sortBy = $request->query('sortBy', 'title');
        $sortDir = $request->query('sortDir', 'asc');

        $query = Game::has('versions');

        if ($sortBy == 'popular') {
            $query->withCount('scores')->orderBy('scores_count', $sortDir);
        } elseif ($sortBy == 'uploaddate') {
            $query->join('game_versions', 'games.id', '=', 'game_versions.game_id')
                  ->select('games.*', 'game_versions.created_at as latest_upload')
                  ->orderBy('latest_upload', $sortDir);
        } else {
            $query->orderBy('title', $sortDir);
        }

        $games = $query->paginate($size, ['*'], 'page', $page + 1);

        return response()->json([
            'page' => intval($page),
            'size' => intval($size),
            'totalElements' => $games->total(),
            'content' => $games->map(function($game) {
                $latest = $game->latestVersion;
                return [
                    'slug' => $game->slug,
                    'title' => $game->title,
                    'description' => $game->description,
                    'thumbnail' => $latest ? "/games/{$game->slug}/{$latest->version}/thumbnail.png" : null,
                    'uploadTimestamp' => $latest ? $latest->created_at->toIso8601String() : null,
                    'author' => $game->author->username,
                    'scoreCount' => $game->scores()->count(),
                ];
            })
        ]);
    }

    public function store(Request $request)
    {
        $error = $this->validateRequest($request, [
            'title' => 'required|min:3|max:60',
            'description' => 'required|min:0|max:200',
        ]);

        if ($error) return $error;

        $slug = Str::slug($request->title);
        if (Game::where('slug', $slug)->exists()) {
            return response()->json(['status' => 'invalid', 'slug' => 'Game title already exists'], 400);
        }

        $game = Game::create([
            'title' => $request->title,
            'description' => $request->description,
            'slug' => $slug,
            'created_by' => $request->user()->id,
        ]);

        return response()->json([
            'status' => 'success',
            'slug' => $game->slug
        ], 201);
    }

    public function show($slug)
    {
        $game = Game::where('slug', $slug)->firstOrFail();
        $latest = $game->latestVersion;

        return response()->json([
            'slug' => $game->slug,
            'title' => $game->title,
            'description' => $game->description,
            'thumbnail' => $latest ? "/games/{$game->slug}/{$latest->version}/thumbnail.png" : null,
            'uploadTimestamp' => $latest ? $latest->created_at->toIso8601String() : null,
            'author' => $game->author->username,
            'scoreCount' => $game->scores()->count(),
            'gamePath' => $latest ? "/games/{$game->slug}/{$latest->version}/" : null,
        ]);
    }

    public function update(Request $request, $slug)
    {
        $game = Game::where('slug', $slug)->firstOrFail();
        if ($game->created_by !== $request->user()->id) {
            return response()->json(['status' => 'forbidden', 'message' => 'You are not the game author'], 403);
        }

        $error = $this->validateRequest($request, [
            'title' => 'required|min:3|max:60',
            'description' => 'required|min:0|max:200',
        ]);

        if ($error) return $error;

        $game->update([
            'title' => $request->title,
            'description' => $request->description,
        ]);

        return response()->json(['status' => 'success']);
    }

    public function destroy($slug, Request $request)
    {
        $game = Game::where('slug', $slug)->firstOrFail();
        if ($game->created_by !== $request->user()->id) {
            return response()->json(['status' => 'forbidden', 'message' => 'You are not the game author'], 403);
        }

        $game->delete();
        return response()->noContent();
    }

    public function upload(Request $request, $slug)
    {
        $game = Game::where('slug', $slug)->firstOrFail();
        if ($game->created_by !== $request->user()->id) {
            return response()->json(['status' => 'forbidden', 'message' => 'You are not the game author'], 403);
        }

        if (!$request->hasFile('zipfile')) {
            return response('No file uploaded', 400);
        }

        $versionNumber = $game->versions()->count() + 1;
        $path = $request->file('zipfile')->storeAs("games/{$game->slug}/{$versionNumber}", 'game.zip');

        GameVersion::create([
            'game_id' => $game->id,
            'version' => $versionNumber,
            'storage_path' => $path,
        ]);

        return response()->json(['status' => 'success'], 201);
    }
}
