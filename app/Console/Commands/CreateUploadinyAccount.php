<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class CreateUploadinyAccount extends Command
{
    protected $signature = 'uploadiny:account {email=bruno@uploadiny.com} {--generate : Save initial credentials to a private local file}';

    protected $description = 'Create the personal Uploadiny account';

    public function handle(): int
    {
        $email = (string) $this->argument('email');
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('A valid email is required.');

            return self::FAILURE;
        }

        if (! $this->accountAvailable($email)) {
            return self::FAILURE;
        }
        $password = $this->option('generate') ? Str::password(24) : $this->secret('Password (at least 12 characters)');
        if (! is_string($password) || strlen($password) < 12) {
            $this->error('Use at least 12 characters.');

            return self::FAILURE;
        }

        return Cache::lock('uploadiny:account', 600)->block(30, fn (): int => $this->createAccount($email, $password));
    }

    private function accountAvailable(string $email): bool
    {
        if (User::where('email', $email)->exists()) {
            $this->error('This account already exists. Its password was not changed.');

            return false;
        }
        if (User::query()->exists()) {
            $this->error('Uploadiny already has its personal account.');

            return false;
        }

        return true;
    }

    private function createAccount(string $email, string $password): int
    {
        // Interactive input happens before the lease; recheck ownership under the lock.
        if (! $this->accountAvailable($email)) {
            return self::FAILURE;
        }
        $createdFile = false;
        try {
            if ($this->option('generate')) {
                $path = Storage::disk('local')->path('initial-login.txt');
                if (is_file($path)) {
                    $this->error('An initial credentials file already exists.');

                    return self::FAILURE;
                }
                if (! $this->storeInitialCredentials("Email: {$email}\nPassword: {$password}\n")) {
                    $this->error('Credentials could not be saved.');

                    return self::FAILURE;
                }
                $createdFile = true;
            }
            User::create(['name' => 'Bruno', 'email' => $email, 'password' => $password]);
        } catch (Throwable $error) {
            if ($createdFile) {
                Storage::disk('local')->delete('initial-login.txt');
            }
            throw $error;
        }
        $this->info('Personal account created. Initial credentials are stored privately when --generate is used.');

        return self::SUCCESS;
    }

    /**
     * Write the credentials to a private temporary file, then publish it, so the
     * password is never readable by others and an interruption leaves no
     * credentials file behind. Mirrors AgentTokenStorage's atomic write.
     */
    private function storeInitialCredentials(string $contents): bool
    {
        $disk = Storage::disk('local');
        $temporaryPath = 'initial-login.txt.next';
        $originalUmask = umask(0077);
        try {
            if (! $disk->put($temporaryPath, $contents)) {
                return false;
            }
            if (! chmod($disk->path($temporaryPath), 0600)) {
                throw new \RuntimeException('Initial credentials could not be secured.');
            }

            return $disk->move($temporaryPath, 'initial-login.txt');
        } finally {
            try {
                $disk->delete($temporaryPath);
            } finally {
                umask($originalUmask);
            }
        }
    }
}
