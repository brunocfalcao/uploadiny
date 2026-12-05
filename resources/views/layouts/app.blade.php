<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="theme-color" content="#eef0f4">
    <title>{{ $title ?? 'Uploadiny' }}</title>
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body>
    @yield('content')
    <div class="toast-region" aria-label="Notifications">
        @if(session('status'))
            @include('toast', ['text' => session('status'), 'transient' => true])
        @endif
        @stack('toasts')
    </div>
    <dialog id="confirm-dialog" class="confirm-dialog" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-message">
        <div class="confirm-dialog-body">
            <h2 id="confirm-dialog-title">Confirm action</h2>
            <p id="confirm-dialog-message"></p>
            <div class="confirm-dialog-actions">
                <button type="button" class="button" id="confirm-dialog-cancel">Cancel</button>
                <button type="button" class="button button-danger" id="confirm-dialog-accept">Confirm</button>
            </div>
        </div>
    </dialog>
</body>
</html>
