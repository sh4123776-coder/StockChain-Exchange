package com.stockchain.exchange.identity;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService service;
    private final CurrentActor currentActor;
    private final boolean secureCookie;

    public AuthController(AuthService service, CurrentActor currentActor,
                          @Value("${stockchain.security.secure-cookie:false}") boolean secureCookie) {
        this.service = service; this.currentActor = currentActor; this.secureCookie = secureCookie;
    }

    @PostMapping("/register")
    ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request, HttpServletResponse response) {
        return auth(service.registerClient(request.name(), request.email(), request.password(), request.bankId()), response);
    }

    @GetMapping("/banks")
    List<AuthService.BankView> banks() { return service.activeBanks(); }

    @PostMapping("/login")
    ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request, HttpServletResponse response) {
        return auth(service.login(request.email(), request.password()), response);
    }

    @PostMapping("/refresh")
    ResponseEntity<AuthResponse> refresh(HttpServletRequest request, HttpServletResponse response) {
        return auth(service.refresh(cookie(request, "stockchain_refresh")), response);
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        service.logout(cookie(request, "stockchain_refresh"));
        Cookie cookie = refreshCookie("");
        cookie.setMaxAge(0);
        response.addCookie(cookie);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    AuthService.UserView me() { return service.current(currentActor.getForPasswordChange().userId()); }

    @PostMapping("/change-password")
    ResponseEntity<AuthResponse> changePassword(@Valid @RequestBody ChangePasswordRequest request, HttpServletResponse response) {
        return auth(service.changePassword(currentActor.getForPasswordChange().userId(), request.currentPassword(), request.newPassword()), response);
    }

    private ResponseEntity<AuthResponse> auth(AuthService.AuthResult result, HttpServletResponse response) {
        response.addCookie(refreshCookie(result.refreshToken()));
        return ResponseEntity.ok(new AuthResponse(result.accessToken(), result.expiresIn(), result.user()));
    }

    private Cookie refreshCookie(String value) {
        Cookie cookie = new Cookie("stockchain_refresh", value);
        cookie.setHttpOnly(true);
        cookie.setSecure(secureCookie);
        cookie.setPath("/api/v1/auth");
        cookie.setAttribute("SameSite", "Strict");
        cookie.setMaxAge((int) Duration.ofDays(7).toSeconds());
        return cookie;
    }

    private String cookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) return "";
        return Arrays.stream(request.getCookies()).filter(c -> c.getName().equals(name)).map(Cookie::getValue).findFirst().orElse("");
    }

    record RegisterRequest(@NotBlank @Size(max = 120) String name, @Email @NotBlank String email,
                           @Size(min = 10, max = 100) String password, @NotBlank String bankId) {}
    record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {}
    record ChangePasswordRequest(@NotBlank String currentPassword, @Size(min = 12, max = 100) String newPassword) {}
    record AuthResponse(String accessToken, long expiresIn, AuthService.UserView user) {}
}
