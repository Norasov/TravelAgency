using AutoMapper;
using TravelAgency.Application.Features.MealPlans;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class MealPlanProfile : Profile
{
    public MealPlanProfile()
    {
        CreateMap<CreateMealPlanDto, MealPlan>(MemberList.Source);
        CreateMap<UpdateMealPlanDto, MealPlan>(MemberList.Source);
        CreateMap<MealPlan, MealPlanDto>();
        CreateMap<MealPlan, MealPlanListItemDto>();
    }
}
