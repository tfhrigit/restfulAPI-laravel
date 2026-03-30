<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Administrator;
use App\Models\Game;
use App\Models\GameVersion;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Admins
        Administrator::create(['username' => 'admin1', 'password' => 'hellouniverse1!']);
        Administrator::create(['username' => 'admin2', 'password' => 'hellouniverse2!']);

        // Developers
        User::create(['username' => 'dev1', 'password' => 'hellobyte1!']);
        User::create(['username' => 'dev2', 'password' => 'hellobyte2!']);

        // Players
        User::create(['username' => 'player1', 'password' => 'helloworld1!']);
        User::create(['username' => 'player2', 'password' => 'helloworld2!']);

        // Games
        $game = Game::create([
            'title' => 'Demo Game 1',
            'slug' => 'demo-game-1',
            'description' => 'This is demo game 1',
            'created_by' => User::where('username', 'dev1')->first()->id,
        ]);

        GameVersion::create([
            'game_id' => $game->id,
            'version' => '1',
            'storage_path' => 'games/demo-game-1/1/game.zip',
        ]);
    }
}
