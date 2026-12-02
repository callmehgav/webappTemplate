using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;
using webappTemplate.Controllers;

namespace webappTemplate.Services;

/// <summary>Enforces view-only access for every protected controller action.</summary>
public sealed class ReadOnlyAdminFilter : IAuthorizationFilter
{
    public const string ClaimType = "admin_read_only";

    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var request = context.HttpContext.Request;
        if (!context.HttpContext.User.HasClaim(ClaimType, "true") ||
            HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method)) return;

        if (context.ActionDescriptor is not ControllerActionDescriptor action) return;
        if (action.ControllerTypeInfo.AsType() == typeof(AdminController) &&
            action.MethodInfo.Name == nameof(AdminController.Logout)) return;

        var requiresLogin = action.MethodInfo.IsDefined(typeof(AuthorizeAttribute), true) ||
            action.ControllerTypeInfo.IsDefined(typeof(AuthorizeAttribute), true) ||
            context.HttpContext.GetEndpoint()?.Metadata.GetMetadata<IAuthorizeData>() is not null;
        if (requiresLogin)
        {
            context.Result = new ObjectResult(new { message = "This guest account is view-only. Changes are not allowed." })
            { StatusCode = StatusCodes.Status403Forbidden };
        }
    }
}
